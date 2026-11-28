import { Link, createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Coins, Download, MessageSquare, Monitor, Plus, X } from "lucide-react";

import { Conversation, ConversationContent, ConversationScrollButton } from "@/components/ai-elements/conversation";
import { Message, MessageContent } from "@/components/ai-elements/message";
import {
  PromptInput,
  PromptInputButton,
  PromptInputFooter,
  PromptInputHeader,
  PromptInputSubmit,
  PromptInputTextarea,
  PromptInputTools,
  usePromptInputAttachments,
  type PromptInputMessage,
} from "@/components/ai-elements/prompt-input";
import { KeroLogo } from "@/components/KeroLogo";
import { KeroTurnView, type KeroTurn } from "@/components/kero/KeroTurnView";
import { PreviewPanel } from "@/components/kero/PreviewPanel";
import { SecretsDialog } from "@/components/kero/SecretsDialog";
import { Button } from "@/components/ui/button";
import { useAgeGuard } from "@/hooks/use-age-guard";
import { MAX_ICON_BYTES, MAX_MESSAGE_CHARS, buildHistory, splitDataUrl, type HistoryEntry } from "@/lib/kero-chat";
import { CREDITS_KEY, DAILY_CREDITS, nextReset, parseCredits, refresh, spend } from "@/lib/kero-credits";
import { deriveTouches } from "@/lib/kero-touches";
import { keroBuild, keroPlan, keroReply, type KeroPlan } from "@/lib/kero.functions";
import type { KeroFile } from "@/lib/kero-preview";
import { loadSecrets, mergeSecrets, saveSecrets, secretsToRecord, type KeroSecret } from "@/lib/kero-secrets";
import { cn } from "@/lib/utils";

function refreshCredits(): number {
  if (typeof window === "undefined") return DAILY_CREDITS;
  const saved = parseCredits(localStorage.getItem(CREDITS_KEY));
  const current = refresh(saved, new Date());
  localStorage.setItem(CREDITS_KEY, JSON.stringify(current));
  return current.remaining;
}

function loadCredits(): number {
  return refreshCredits();
}

function spendCredit(): number {
  if (typeof window === "undefined") return DAILY_CREDITS;

  const saved = parseCredits(localStorage.getItem(CREDITS_KEY));
  const current = refresh(saved, new Date());
  const updated = spend(current);

  if (!updated) return 0;

  localStorage.setItem(CREDITS_KEY, JSON.stringify(updated));
  return updated.remaining;
}

function nextResetText(): string {
  return nextReset(new Date()).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export const Route = createFileRoute("/kero")({
  head: () => ({
    meta: [
      { title: "Kero IA — Crea tu web hablando" },
      {
        name: "description",
        content: "Cuéntale a Kero qué web necesitas: piensa un plan, escribe los archivos y te enseña la vista previa.",
      },
      { property: "og:title", content: "Kero IA — Crea tu web hablando" },
      { property: "og:description", content: "Pide una web en español y Kero la construye ante tus ojos." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: KeroStudio,
});

type UserTurn = { id: string; role: "user"; text: string; image?: string };
type Turn = UserTurn | KeroTurn;
type Project = { plan: KeroPlan; files: KeroFile[] };
type Pending = { turnId: string; prompt: string; history: HistoryEntry[]; plan: KeroPlan };

const SUGGESTIONS = [
  "Haz una web de cafetería",
  "Una web para mi taller de bicis con horarios y contacto",
  "Un portfolio para una fotógrafa",
];

const CONNECTION_ERROR = "No se pudo contactar con Kero. Revisa tu conexión e inténtalo de nuevo.";

function newId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function KeroStudio() {
  const status = useAgeGuard();

  const replyFn = useServerFn(keroReply);
  const planFn = useServerFn(keroPlan);
  const buildFn = useServerFn(keroBuild);

  const [turns, setTurns] = useState<Turn[]>([]);
  const turnsRef = useRef<Turn[]>([]);
  const [project, setProjectState] = useState<Project | null>(null);
  const projectRef = useRef<Project | null>(null);
  const [icon, setIconState] = useState<string | null>(null);
  const iconRef = useRef<string | null>(null);
  const [secrets, setSecretsState] = useState<KeroSecret[]>([]);
  const secretsRef = useRef<KeroSecret[]>([]);
  const pendingRef = useRef<Pending | null>(null);

  const [credits, setCredits] = useState<number>(20);
  const [showQuotaBanner, setShowQuotaBanner] = useState<boolean>(false);
  const [busy, setBusy] = useState(false);
  const [waitingSecrets, setWaitingSecrets] = useState(false);
  const [composerError, setComposerError] = useState<string | null>(null);
  const [mobileView, setMobileView] = useState<"chat" | "preview">("chat");

  useEffect(() => {
    const stored = loadSecrets();
    secretsRef.current = stored;
    setSecretsState(stored);
    const c = refreshCredits();
    setCredits(c);
  }, []);

  const setTurnsSynced = useCallback((updater: (t: Turn[]) => Turn[]) => {
    turnsRef.current = updater(turnsRef.current);
    setTurns(turnsRef.current);
  }, []);

  const patchKero = useCallback(
    (id: string, patch: Partial<KeroTurn>) => {
      setTurnsSynced((ts) => ts.map((t) => (t.id === id && t.role === "kero" ? { ...t, ...patch } : t)));
    },
    [setTurnsSynced],
  );

  function setProject(p: Project | null) {
    projectRef.current = p;
    setProjectState(p);
  }
  function setIcon(url: string | null) {
    iconRef.current = url;
    setIconState(url);
  }
  function setSecrets(next: KeroSecret[]) {
    secretsRef.current = next;
    setSecretsState(next);
    saveSecrets(next);
  }

  function historyBefore(turnId: string): HistoryEntry[] {
    const all = turnsRef.current;
    const index = all.findIndex((t) => t.id === turnId);
    const previous = index === -1 ? all : all.slice(0, index);
    return buildHistory(
      previous.map((t) =>
        t.role === "user"
          ? { role: "user" as const, text: t.text }
          : { role: "kero" as const, text: [t.reply, t.summary].filter(Boolean).join("\n") },
      ),
    );
  }

  async function runBuild(turnId: string, prompt: string, history: HistoryEntry[], plan: KeroPlan) {
    patchKero(turnId, { status: "building", buildStarted: true });
    try {
      const result = await buildFn({
        data: {
          prompt,
          history,
          plan: { name: plan.name, description: plan.description, features: plan.features },
          ...(projectRef.current ? { currentFiles: projectRef.current.files.slice(0, 12) } : {}),
          useIcon: Boolean(iconRef.current),
          complex: plan.complex,
          secretNames: secretsRef.current.map((s) => s.name),
        },
      });
      if (!result.ok) {
        patchKero(turnId, { status: "error", error: result.error });
        return;
      }

      // Descontar 1 crédito al completar la web
      const remaining = spendCredit();
      setCredits(remaining);
      if (remaining === 0) setShowQuotaBanner(true);

      // Fase de toques finales honesta y animada
      const touches = deriveTouches(result.value.files, result.value.touchNames);
      patchKero(turnId, { status: "finishing", touches, touchesShown: 1 });

      for (let i = 2; i <= touches.length; i++) {
        await new Promise((r) => setTimeout(r, 600));
        patchKero(turnId, { touchesShown: i });
      }
      await new Promise((r) => setTimeout(r, 500));

      patchKero(turnId, { status: "done", files: result.value.files, summary: result.value.summary });
      setProject({ plan, files: result.value.files });
    } catch (error) {
      console.error("Kero build failed", error);
      patchKero(turnId, { status: "error", error: CONNECTION_ERROR });
    }
  }

  async function runTurn(prompt: string, image?: string) {
    const userId = newId();
    const keroId = newId();
    const history = historyBefore(userId);
    setTurnsSynced((ts) => [
      ...ts,
      { id: userId, role: "user", text: prompt, ...(image ? { image } : {}) },
      { id: keroId, role: "kero", status: "replying" },
    ]);
    setBusy(true);

    try {
      const currentCredits = refreshCredits();
      setCredits(currentCredits);

      const reply = await replyFn({
        data: {
          prompt,
          history,
          hasImage: Boolean(image),
          hasProject: Boolean(projectRef.current),
          credits: currentCredits,
          ageGroup: status === "junior" ? "junior" : "adult",
        },
      });
      if (!reply.ok) {
        patchKero(keroId, { status: "error", error: reply.error });
        return;
      }
      if (reply.value.intent === "chat" || currentCredits <= 0) {
        if (currentCredits <= 0) setShowQuotaBanner(true);
        patchKero(keroId, { status: "chat", reply: reply.value.reply });
        return;
      }

      patchKero(keroId, { status: "thinking", reply: reply.value.reply });
      const started = Date.now();
      const currentPlan = projectRef.current?.plan;
      const attachedImage = splitDataUrl(image);
      const planned = await planFn({
        data: {
          prompt,
          history,
          ...(attachedImage ? { image: attachedImage } : {}),
          ...(currentPlan
            ? {
                currentPlan: {
                  name: currentPlan.name,
                  description: currentPlan.description,
                  features: currentPlan.features,
                },
              }
            : {}),
          savedSecretNames: secretsRef.current.map((s) => s.name),
        },
      });
      const thoughtSeconds = Math.max(1, Math.round((Date.now() - started) / 1000));
      if (!planned.ok) {
        patchKero(keroId, { status: "error", error: planned.error, thoughtSeconds });
        return;
      }

      const plan = planned.value;
      if (plan.useAttachedIcon && image) setIcon(image);
      patchKero(keroId, { plan, thoughtSeconds });

      if (plan.secretsNeeded.length > 0) {
        pendingRef.current = { turnId: keroId, prompt, history, plan };
        patchKero(keroId, { status: "secrets" });
        setWaitingSecrets(true);
        return;
      }

      await runBuild(keroId, prompt, history, plan);
    } catch (error) {
      console.error("Kero turn failed", error);
      patchKero(keroId, { status: "error", error: CONNECTION_ERROR });
    } finally {
      setBusy(false);
    }
  }

  async function resumeAfterSecrets(result: "saved" | "skipped", incoming: KeroSecret[]) {
    const pending = pendingRef.current;
    if (!pending) return;
    pendingRef.current = null;
    setWaitingSecrets(false);
    if (incoming.length) setSecrets(mergeSecrets(secretsRef.current, incoming));
    patchKero(pending.turnId, { secretsResult: result });
    setBusy(true);
    try {
      await runBuild(pending.turnId, pending.prompt, pending.history, pending.plan);
    } finally {
      setBusy(false);
    }
  }

  function retry(keroId: string) {
    if (busy) return;
    const all = turnsRef.current;
    const index = all.findIndex((t) => t.id === keroId);
    const user = all[index - 1];
    if (!user || user.role !== "user") return;
    setTurnsSynced((ts) => ts.filter((t) => t.id !== keroId && t.id !== user.id));
    void runTurn(user.text, user.image);
  }

  function handleSubmit(message: PromptInputMessage) {
    setComposerError(null);
    const text = message.text.trim().slice(0, MAX_MESSAGE_CHARS);
    if (!text || busy || waitingSecrets) return;
    const image = message.files.find((f) => f.mediaType?.startsWith("image/"))?.url;
    if (image && !splitDataUrl(image)) {
      setComposerError("Esa imagen no se pudo leer. Prueba con un PNG, JPG, WEBP o GIF.");
      return;
    }
    void runTurn(text, image);
  }

  function resetChat() {
    if (busy) return;
    pendingRef.current = null;
    setWaitingSecrets(false);
    setTurnsSynced(() => []);
    setProject(null);
    setIcon(null);
  }

  function downloadProjectZip() {
    if (!project || project.files.length === 0) return;
    const zipName = `${(project.plan.name || "kero-web").toLowerCase().replace(/[^a-z0-9_-]/g, "-")}.html`;
    const mainFile = project.files.find((f) => f.path.endsWith("index.html")) ?? project.files[0];
    if (!mainFile) return;
    const blob = new Blob([mainFile.content], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = zipName;
    a.click();
    URL.revokeObjectURL(a);
  }

  const secretRecord = useMemo(() => secretsToRecord(secrets), [secrets]);
  const building = turns.some((t) => t.role === "kero" && (t.status === "building" || t.status === "finishing"));

  if (!status) {
    return <div className="min-h-screen bg-background" />;
  }

  return (
    <div className="flex h-dvh flex-col bg-background text-foreground">
      <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b px-3 sm:px-4">
        <div className="flex min-w-0 items-center gap-2">
          <Button asChild variant="ghost" size="icon" aria-label="Volver al inicio">
            <Link to="/inicio">
              <ArrowLeft />
            </Link>
          </Button>
          <KeroLogo eager className="h-8 w-8" />
          <span className="font-display text-lg font-bold">Kero</span>
          <span className="hidden rounded bg-accent px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-accent-foreground sm:inline">
            IA
          </span>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 rounded-full border bg-muted/40 px-2.5 py-1 text-xs font-medium">
            <Coins className="h-3.5 w-3.5 text-primary" />
            <span>{credits}</span>
            <span className="text-muted-foreground">/20</span>
          </div>

          {project && (
            <Button variant="outline" size="sm" onClick={downloadProjectZip} title="Descargar código">
              <Download className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Descargar</span>
            </Button>
          )}

          <SecretsDialog
            secrets={secrets}
            onAdd={(s) => setSecrets(mergeSecrets(secretsRef.current, [s]))}
            onRemove={(name) => setSecrets(secretsRef.current.filter((s) => s.name !== name))}
          />
          <Button variant="outline" size="sm" onClick={resetChat} disabled={busy || turns.length === 0}>
            <Plus /> <span className="hidden sm:inline">Nueva web</span>
          </Button>
        </div>
      </header>

      {showQuotaBanner && (
        <div className="flex shrink-0 items-center justify-between gap-3 border-b bg-amber-500/10 px-4 py-2 text-xs text-amber-900 dark:text-amber-200">
          <span>
            Tus 20 créditos diarios están agotados. Se renovarán a las 8:00 AM ({nextResetText()}). Mientras tanto, puedes seguir charlando sobre tus ideas con Kero.
          </span>
          <button
            type="button"
            onClick={() => setShowQuotaBanner(false)}
            aria-label="Cerrar aviso"
            className="rounded p-0.5 hover:bg-amber-500/20"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <div className="flex shrink-0 border-b lg:hidden">
        {(["chat", "preview"] as const).map((v) => (
          <button
            key={v}
            type="button"
            onClick={() => setMobileView(v)}
            className={cn(
              "flex flex-1 items-center justify-center gap-1.5 py-2 text-sm font-medium",
              mobileView === v ? "border-b-2 border-primary text-foreground" : "text-muted-foreground",
            )}
          >
            {v === "chat" ? <MessageSquare className="h-4 w-4" /> : <Monitor className="h-4 w-4" />}
            {v === "chat" ? "Chat" : "Vista previa"}
          </button>
        ))}
      </div>

      <div className="flex min-h-0 flex-1">
        <section
          className={cn(
            "min-h-0 w-full flex-col border-r lg:flex lg:w-[440px] lg:shrink-0 xl:w-[480px]",
            mobileView === "chat" ? "flex" : "hidden",
          )}
        >
          <Conversation className="min-h-0">
            <ConversationContent className="gap-6 px-4 py-6">
              {turns.length === 0 ? (
                <div className="flex flex-col items-center py-10 text-center">
                  <KeroLogo eager className="h-24 w-24" />
                  <h1 className="mt-4 text-2xl font-bold">Hola, soy Kero.</h1>
                  <p className="mt-2 max-w-xs text-sm text-muted-foreground">
                    Dime qué web necesitas. Primero te respondo, luego pienso un plan y después escribo
                    los archivos.
                  </p>
                  <div className="mt-6 flex w-full flex-col gap-2">
                    {SUGGESTIONS.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => void runTurn(s)}
                        className="rounded-lg border bg-card px-4 py-2.5 text-left text-sm transition-colors hover:border-primary hover:bg-secondary"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                  {status === "junior" && (
                    <p className="mt-6 text-xs text-muted-foreground">
                      Si tu web necesita claves o datos personales, pide ayuda a un adulto.
                    </p>
                  )}
                </div>
              ) : (
                turns.map((t) =>
                  t.role === "user" ? (
                    <Message key={t.id} from="user">
                      <MessageContent className="group-[.is-user]:bg-primary group-[.is-user]:text-primary-foreground">
                        {t.image && (
                          <img src={t.image} alt="Imagen adjunta" className="h-20 w-20 rounded-md object-cover" />
                        )}
                        <p className="whitespace-pre-wrap">{t.text}</p>
                      </MessageContent>
                    </Message>
                  ) : (
                    <KeroTurnView
                      key={t.id}
                      turn={t}
                      onSaveSecrets={(s) => void resumeAfterSecrets("saved", s)}
                      onSkipSecrets={() => void resumeAfterSecrets("skipped", [])}
                      onRetry={() => retry(t.id)}
                    />
                  ),
                )
              )}
            </ConversationContent>
            <ConversationScrollButton />
          </Conversation>

          <div className="shrink-0 border-t bg-background p-3">
            <PromptInput
              onSubmit={handleSubmit}
              accept="image/png,image/jpeg,image/webp,image/gif"
              maxFiles={1}
              maxFileSize={MAX_ICON_BYTES}
              onError={(err) =>
                setComposerError(
                  err.code === "max_file_size"
                    ? "La imagen pesa demasiado. Usa una de menos de 4 MB."
                    : err.code === "accept"
                      ? "Solo puedes adjuntar imágenes PNG, JPG, WEBP o GIF."
                      : "Solo puedes adjuntar una imagen por mensaje.",
                )
              }
              className="bg-card"
            >
              <AttachmentPreview />
              <PromptInputTextarea
                placeholder={waitingSecrets ? "Responde primero a la tarjeta de claves…" : "Pídele a Kero una web…"}
                disabled={waitingSecrets}
              />
              <PromptInputFooter>
                <PromptInputTools>
                  <AttachButton disabled={busy || waitingSecrets} />
                </PromptInputTools>
                <PromptInputSubmit status={busy ? "submitted" : "ready"} disabled={busy || waitingSecrets} />
              </PromptInputFooter>
            </PromptInput>
            {composerError && <p className="mt-2 text-xs text-destructive">{composerError}</p>}
            <p className="mt-2 text-center text-[11px] text-muted-foreground">
              Adjunta una imagen y pide "úsala como icono" para ponerla de logo.
            </p>
          </div>
        </section>

        <section className={cn("min-h-0 flex-1 lg:block", mobileView === "preview" ? "block" : "hidden")}>
          <PreviewPanel
            name={project?.plan.name ?? null}
            files={project?.files ?? []}
            iconDataUrl={icon}
            secrets={secretRecord}
            building={building}
          />
        </section>
      </div>
    </div>
  );
}

function AttachButton({ disabled }: { disabled?: boolean }) {
    const { openFileDialog } = usePromptInputAttachments();
  return (
    <PromptInputButton type="button" onClick={openFileDialog} disabled={disabled} aria-label="Adjuntar icono">
      <Coins className="h-4 w-4" />
    </PromptInputButton>
  );
}

function AttachmentPreview() {
  const { files, removeFile } = usePromptInputAttachments();
  const file = files[0];
  if (!file) return null;
  return (
    <PromptInputHeader>
      <div className="flex items-center gap-2 rounded-md border bg-background/80 p-1.5 text-xs">
        {file.url ? (
          <img src={file.url} alt={file.name ?? "Adjunto"} className="h-10 w-10 rounded object-cover" />
        ) : (
          <div className="h-10 w-10 rounded bg-muted" />
        )}
        <span className="max-w-[160px] truncate text-muted-foreground">{file.name ?? "icono"}</span>
        <button
          type="button"
          onClick={() => removeFile(file.id)}
          className="ml-auto rounded p-1 hover:bg-muted"
          aria-label="Quitar icono"
        >
          <X className="h-3 w-3" />
        </button>
      </div>
    </PromptInputHeader>
  );
}

