import { Link, createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { strToU8, zipSync } from "fflate";
import { prepareReactExport } from "@/lib/kero-react-export";
import { buildPreviewDoc } from "@/lib/kero-preview";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ChefHat, Coins, FileCode2, Globe, History as HistoryIcon, MessageSquare, Mic, Monitor, Pencil, Plus, Trash2, Wrench, X } from "lucide-react";

import { Conversation, ConversationContent, ConversationScrollButton } from "@/components/ai-elements/conversation";
import { Message, MessageContent } from "@/components/ai-elements/message";
import {
  PromptInput,
  PromptInputProvider,
  PromptInputButton,
  PromptInputFooter,
  PromptInputHeader,
  PromptInputSubmit,
  PromptInputTextarea,
  PromptInputTools,
  usePromptInputAttachments,
  usePromptInputController,
  type PromptInputMessage,
} from "@/components/ai-elements/prompt-input";
import { KeroLogo } from "@/components/KeroLogo";
import { KeroTurnView, type KeroTurn } from "@/components/kero/KeroTurnView";
import { KeroChef } from "@/components/kero/KeroChef";
import { PreviewPanel } from "@/components/kero/PreviewPanel";
import { SecretsDialog } from "@/components/kero/SecretsDialog";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useAgeGuard } from "@/hooks/use-age-guard";
import { MAX_ICON_BYTES, MAX_MESSAGE_CHARS, buildHistory, splitDataUrl, type HistoryEntry } from "@/lib/kero-chat";
import { CREDITS_KEY, DAILY_CREDITS, nextReset, parseCredits, refresh, spend, readBlackFridayBonus, spendBlackFridayBonus } from "@/lib/kero-credits";
import { deriveTouches } from "@/lib/kero-touches";
import { keroBuild, keroIllustration, keroPlan, keroReply, keroReview, keroVisionReply, keroWebSearch, type KeroPlan } from "@/lib/kero.functions";
import type { KeroFile } from "@/lib/kero-preview";
import { loadSecrets, mergeSecrets, saveSecrets, secretsToRecord, type KeroSecret } from "@/lib/kero-secrets";
import { cn } from "@/lib/utils";
import { deleteConversation, listConversations, saveConversation, type StoredConversation } from "@/lib/kero-history";
import { illustrationFromSvg, illustrationSvg, isIllustrationEditRequest, isIllustrationRequest } from "@/lib/kero-illustrations";
import { publishCommunitySite, publicSiteUrl } from "@/lib/kero-community";

function selectEditContext(files: KeroFile[], prompt: string) {
  const maxFiles = 28;
  const maxChars = 110_000;
  const words = new Set((prompt.toLowerCase().match(/[a-záéíóúñ0-9_-]{3,}/g) ?? []).filter((word) => !["para", "con", "que", "una", "web", "quiero", "cambia", "agrega", "quita", "haz"].includes(word)));
  const score = (file: KeroFile) => {
    const path = file.path.toLowerCase();
    let value = 0;
    if (path === "index.html" || path.endsWith("/index.html")) value += 100;
    if (/\.(css|scss)$/.test(path)) value += 35;
    if (/\.(js|ts|jsx|tsx)$/.test(path)) value += 30;
    if (/(main|app|style|global|index|config)/.test(path)) value += 18;
    for (const word of words) if (path.includes(word)) value += 12;
    return value;
  };
  const ordered = [...files].sort((a, b) => score(b) - score(a) || a.content.length - b.content.length);
  const selected: KeroFile[] = [];
  let used = 0;
  for (const file of ordered) {
    if (selected.length >= maxFiles) break;
    if (used + file.content.length > maxChars) continue;
    selected.push(file);
    used += file.content.length;
  }
  return {
    files: selected,
    omittedPaths: files.filter((file) => !selected.some((item) => item.path === file.path)).map((file) => file.path),
  };
}

function compactEditHistory(history: HistoryEntry[]): HistoryEntry[] {
  const recent = history.slice(-8);
  let remaining = 12_000;
  const compacted: HistoryEntry[] = [];
  for (const entry of [...recent].reverse()) {
    if (remaining <= 0) break;
    const text = entry.text.slice(-remaining);
    compacted.unshift({ ...entry, text });
    remaining -= text.length;
  }
  return compacted;
}

function refreshCredits(): number {
  if (typeof window === "undefined") return DAILY_CREDITS;
  const saved = parseCredits(localStorage.getItem(CREDITS_KEY));
  const current = refresh(saved, new Date());
  localStorage.setItem(CREDITS_KEY, JSON.stringify(current));
  return current.remaining + readBlackFridayBonus();
}

function loadCredits(): number {
  return refreshCredits();
}

function spendCredit(): number {
  if (typeof window === "undefined") return DAILY_CREDITS;

  const saved = parseCredits(localStorage.getItem(CREDITS_KEY));
  const current = refresh(saved, new Date());
  if (spendBlackFridayBonus()) return current.remaining + readBlackFridayBonus();
  const updated = spend(current);

  if (!updated) return readBlackFridayBonus();

  localStorage.setItem(CREDITS_KEY, JSON.stringify(updated));
  return updated.remaining + readBlackFridayBonus();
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

type UserTurn = { id: string; role: "user"; text: string; image?: string; htmlFileName?: string };
type Turn = UserTurn | KeroTurn;
type Project = { plan: KeroPlan; files: KeroFile[] };
type Pending = { turnId: string; prompt: string; history: HistoryEntry[]; plan: KeroPlan };

const SUGGESTIONS = [
  "Haz una web de cafetería",
  "Una web para mi taller de bicis con horarios y contacto",
  "Un portfolio para una fotógrafa",
  "Haz una imagen de un perro",
];

function describeUnexpectedError(error: unknown, phase: string): string {
  const message = error instanceof Error ? error.message.trim() : "";
  const detail = message && message !== "Failed to fetch" && message !== "Network Error"
    ? message.slice(0, 300)
    : message
      ? "El navegador o el servidor informó un fallo de red."
      : "No se recibió un detalle técnico del error.";
  return "Falló la fase de " + phase + ". " + detail;
}

function requestsWebSearch(prompt: string): boolean {
  const text = prompt.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  if (!text || /\b(no\s+(?:quiero\s+)?(?:busques|buscar|investigar|consultar)|deja\s+de\s+buscar)\b/.test(text)) return false;

  // Crear una web, app o juego no es una petición de búsqueda.
  // La palabra "web" por sí sola nunca activa el buscador.
  const buildIntent = /\b(?:haz|hazme|hacer|crea|creame|crear|construye|construir|disena|disenar|programa|programar|desarrolla|desarrollar|quiero|necesito|prepara|arma)\b[\s\S]{0,55}\b(?:web|sitio|pagina|juego|app|aplicacion)\b/.test(text);
  const explicitResearch = /\b(?:busca|buscar|buscame|investiga|investigar|consulta|consultar|averigua|localiza|encuentra|verifica|comprueba)\b[\s\S]{0,45}\b(?:en internet|en la web|fuentes|informacion|noticias|datos|sobre)\b/.test(text);
  const directSearch = /\b(busca(?:r|me|nos|n|ndo|queda)?|investiga(?:r|cion)?|consulta(?:r)?|averigua|localiza|encuentra|verifica|comprueba)\b/.test(text);

  return explicitResearch || (directSearch && !buildIntent);
}

function asksAboutAttachedImage(prompt: string): boolean {
  return /\b(qué|que)\s+(ves|hay|aparece|sale|se ve|contiene)|\b(describe|analiza|examina|lee|identifica|reconoce)\b[\s\S]{0,50}\b(imagen|foto|fotografía|captura|archivo|aquí|esto|esta)\b|\b(imagen|foto|fotografía|captura)\b[\s\S]{0,50}\b(qué|que)\b/i.test(prompt)
    || /^\s*(qué|que)\s+(es|hay)\s+(esto|aquí)\??\s*$/i.test(prompt);
}

function requestedBuildTimerSeconds(prompt: string): number | null {
  const match = prompt.match(/(?:temporizador|timer|espera|esperar|en)\s*(?:de\s*)?(\d{1,4})\s*(segundos?|secs?|s|minutos?|mins?|min)\b/i)
    ?? prompt.match(/(\d{1,4})\s*(segundos?|secs?|s|minutos?|mins?|min)\b/i);
  if (!match) return /temporizador|timer/i.test(prompt) ? 30 : null;
  const amount = Number(match[1]);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const unit = (match[2] ?? "s").toLowerCase();
  const seconds = /^(m|min|mins|minuto|minutos)$/.test(unit) ? amount * 60 : amount;
  return Math.min(3600, Math.max(1, seconds));
}
function newId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function KeroStudio() {
  const status = useAgeGuard();

  const replyFn = useServerFn(keroReply);
  const visionFn = useServerFn(keroVisionReply);
  const webSearchFn = useServerFn(keroWebSearch);
  const planFn = useServerFn(keroPlan);
  const buildFn = useServerFn(keroBuild);
  const reviewFn = useServerFn(keroReview);
  const illustrationFn = useServerFn(keroIllustration);

  const [turns, setTurns] = useState<Turn[]>([]);
  const [conversationId, setConversationId] = useState(() => newId());
  const [conversations, setConversations] = useState<StoredConversation[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [historyReady, setHistoryReady] = useState(false);
  const turnsRef = useRef<Turn[]>([]);
  const [project, setProjectState] = useState<Project | null>(null);
  const projectRef = useRef<Project | null>(null);
  const [icon, setIconState] = useState<string | null>(null);
  const iconRef = useRef<string | null>(null);
  const [secrets, setSecretsState] = useState<KeroSecret[]>([]);
  const secretsRef = useRef<KeroSecret[]>([]);
  const pendingRef = useRef<Pending | null>(null);
  const resumeAttemptedRef = useRef(new Set<string>());

  const [credits, setCredits] = useState<number>(20);
  const [mode, setMode] = useState<"build" | "chat">("build");
  const [showQuotaBanner, setShowQuotaBanner] = useState<boolean>(false);
  const [busy, setBusy] = useState(false);
  const [waitingSecrets, setWaitingSecrets] = useState(false);
  const [composerError, setComposerError] = useState<string | null>(null);
  const [mobileView, setMobileView] = useState<"chat" | "preview">("chat");
  const [showChef, setShowChef] = useState(false);
  const [htmlFile, setHtmlFile] = useState<File | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [publishedUrl, setPublishedUrl] = useState<string | null>(null);
  const [publishError, setPublishError] = useState<string | null>(null);
  const htmlFileInputRef = useRef<HTMLInputElement | null>(null);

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

  async function handlePublish() {
    if (!project || publishing || publishedUrl) return;
    setPublishing(true);
    setPublishError(null);
    try {
      const site = await publishCommunitySite({ files: project.files, title: project.plan.name, description: project.plan.description, iconDataUrl: icon });
      setPublishedUrl(publicSiteUrl(site));
    } catch (error) {
      setPublishError(error instanceof Error ? error.message : "No se pudo publicar la web.");
    } finally {
      setPublishing(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    void listConversations().then((items) => {
      if (cancelled) return;
      setConversations(items);
      const active = items[0];
      if (active) {
        const restoredTurns = (active.turns as Turn[]).map((turn) => {
          if (turn.role !== "kero") return turn;
          if (["reading", "replying", "drawing", "searching", "thinking", "waiting", "secrets", "building", "checking", "react", "finishing"].includes(turn.status)) {
            return { ...turn, pausedFrom: turn.status, status: "paused" as const };
          }
          return turn;
        });
        turnsRef.current = restoredTurns;
        setTurns(restoredTurns);
        const restoredProject = active.project as Project | null;
        projectRef.current = restoredProject;
        setProjectState(restoredProject);
        iconRef.current = active.icon;
        setIconState(active.icon);
        setConversationId(active.id);
      }
      setHistoryReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!historyReady) return;
    if (turns.length === 0 && !project) return;

    const firstUser = turns.find((turn) => turn.role === "user");
    const record: StoredConversation = {
      id: conversationId,
      title: conversations.find((item) => item.id === conversationId)?.title ?? (firstUser?.role === "user" ? firstUser.text.trim().slice(0, 48) || "Nueva conversación" : "Nueva conversación"),
      updatedAt: Date.now(),
      turns,
      project,
      icon,
    };
    void saveConversation(record).then((saved) => {
      if (!saved) return;
      setConversations((items) => [record, ...items.filter((item) => item.id !== record.id)].sort((a, b) => b.updatedAt - a.updatedAt));
    });
  }, [conversationId, turns, project, icon, historyReady]);

  function persistCurrentConversation() {
    if (turnsRef.current.length === 0 && !projectRef.current) return;
    const firstUser = turnsRef.current.find((turn) => turn.role === "user");
    const record: StoredConversation = {
      id: conversationId,
      title: firstUser?.role === "user" ? firstUser.text.trim().slice(0, 48) || "Nueva conversación" : "Nueva conversación",
      updatedAt: Date.now(),
      turns: turnsRef.current,
      project: projectRef.current,
      icon: iconRef.current,
    };
    void saveConversation(record);
  }

  function openConversation(record: StoredConversation) {
    if (busy) return;
    persistCurrentConversation();
    const restoredTurns = (record.turns as Turn[]).map((turn) => {
      if (turn.role !== "kero") return turn;
      if (["reading", "replying", "drawing", "searching", "thinking", "waiting", "secrets", "building", "checking", "react", "finishing"].includes(turn.status)) {
        return { ...turn, pausedFrom: turn.status, status: "paused" as const };
      }
      return turn;
    });
    turnsRef.current = restoredTurns;
    setTurns(restoredTurns);
    const restoredProject = record.project as Project | null;
    projectRef.current = restoredProject;
    setProjectState(restoredProject);
    iconRef.current = record.icon;
    setIconState(record.icon);
    setConversationId(record.id);
    setShowHistory(false);
    setWaitingSecrets(false);
    pendingRef.current = null;
  }

  function startNewConversation() {
    if (busy) return;
    persistCurrentConversation();
    pendingRef.current = null;
    setWaitingSecrets(false);
    turnsRef.current = [];
    setTurns([]);
    projectRef.current = null;
    setProjectState(null);
    setPublishedUrl(null);
    setPublishError(null);
    iconRef.current = null;
    setIconState(null);
    setConversationId(newId());
    setShowHistory(false);
  }

  function renameConversation(record: StoredConversation) {
    const nextTitle = window.prompt("Nuevo nombre de la conversación", record.title);
    if (!nextTitle?.trim()) return;
    const updated = { ...record, title: nextTitle.trim().slice(0, 60), updatedAt: Date.now() };
    void saveConversation(updated);
    setConversations((items) => [updated, ...items.filter((item) => item.id !== updated.id)].sort((a, b) => b.updatedAt - a.updatedAt));
  }

  function removeConversation(record: StoredConversation) {
    if (!window.confirm(`¿Eliminar la conversación "${record.title}"?`)) return;
    void deleteConversation(record.id);
    setConversations((items) => items.filter((item) => item.id !== record.id));
    if (record.id === conversationId) {
      turnsRef.current = [];
      setTurns([]);
      projectRef.current = null;
      setProjectState(null);
      iconRef.current = null;
      setIconState(null);
      setConversationId(newId());
    }
  }

  function historyBefore(turnId: string): HistoryEntry[] {
    const all = turnsRef.current;
    const index = all.findIndex((t) => t.id === turnId);
    const previous = index === -1 ? all : all.slice(0, index);
    return buildHistory(
      previous.map((t) =>
        t.role === "user"
          ? { role: "user" as const, text: t.text }
          : { role: "kero" as const, text: [t.reply, t.summary, t.error].filter(Boolean).join("\n") },
      ),
    );
  }

  async function runBuild(turnId: string, prompt: string, history: HistoryEntry[], plan: KeroPlan) {
    patchKero(turnId, { status: "building", buildStarted: true });
    try {
      const editingExisting = plan.operation === "edit" && Boolean(projectRef.current?.files.length);
      const editContext = editingExisting && projectRef.current
        ? selectEditContext(projectRef.current.files, prompt)
        : null;
      const result = await buildFn({
        data: {
          prompt,
          history: editingExisting ? compactEditHistory(history) : history,
          plan: { name: plan.name, description: plan.description, features: plan.features, operation: plan.operation },
          ...(editContext ? { currentFiles: editContext.files, omittedFilePaths: editContext.omittedPaths } : {}),
          useIcon: Boolean(iconRef.current),
          complex: plan.complex,
          secretNames: secretsRef.current.map((s) => s.name),
        },
      });
      if (!result.ok) {
        patchKero(turnId, { status: "error", error: result.error });
        return;
      }

      patchKero(turnId, { status: "checking", files: result.value.files });
      const editing = plan.operation === "edit" && Boolean(projectRef.current?.files.length);
      let finalFiles = result.value.files;
      let reviewSummary = editing ? "Cambios aplicados a la web existente; los demás archivos se conservaron." : "Archivos generados y comprobación básica completada.";
      let mergedFiles: KeroFile[] | null = null;
      if (editing && projectRef.current) {
        if (!result.value.files.length && !result.value.deletePaths?.length) {
          patchKero(turnId, { status: "error", error: "Kero no devolvió cambios. La web anterior se conserva intacta." });
          return;
        }
        const merged = new Map(projectRef.current.files.map((file) => [file.path, file]));
        const changedPaths = new Set<string>();
        for (const file of result.value.files) {
          if (!file.path || file.path.startsWith("/") || file.path.split("/").includes("..") || !file.content.trim() || changedPaths.has(file.path)) {
            patchKero(turnId, { status: "error", error: "La edición devolvió un archivo inválido o duplicado. La web anterior se conserva intacta." });
            return;
          }
          changedPaths.add(file.path);
          merged.set(file.path, file);
        }
        for (const path of result.value.deletePaths ?? []) {
          if (!path || path.startsWith("/") || path.split("/").includes("..")) {
            patchKero(turnId, { status: "error", error: "La edición devolvió una ruta de eliminación inválida. La web anterior se conserva intacta." });
            return;
          }
          merged.delete(path);
        }
        mergedFiles = Array.from(merged.values());
        if (!mergedFiles.some((file) => file.path === "index.html" || file.path.endsWith(".html"))) {
          patchKero(turnId, { status: "error", error: "La edición no conservó el archivo principal. La web anterior se conserva intacta." });
          return;
        }
        finalFiles = mergedFiles;
      }

      // Revisar solo los archivos modificados en una edición: los archivos
      // intactos nunca se envían al revisor ni se reemplazan por su respuesta.
      const reviewFiles = editing ? result.value.files : finalFiles;
      const reviewSize = reviewFiles.reduce((total, file) => total + file.content.length, 0);
      const canReview = reviewFiles.length > 0 && reviewFiles.length <= 30 && reviewSize <= 14_000;
      if (canReview) {
        try {
          const reviewed = await reviewFn({ data: { files: reviewFiles } });
          if (reviewed.ok) {
            const returned = reviewed.value.files;
            const expectedPaths = new Set(reviewFiles.map((file) => file.path));
            const returnedPaths = new Set(returned.map((file) => file.path));
            const validReview = returned.length === reviewFiles.length
              && returnedPaths.size === expectedPaths.size
              && returned.every((file) => expectedPaths.has(file.path) && Boolean(file.content?.trim()));
            if (validReview) {
              if (editing && mergedFiles) {
                const reviewedByPath = new Map(returned.map((file) => [file.path, file]));
                finalFiles = mergedFiles.map((file) => reviewedByPath.get(file.path) ?? file);
              } else {
                finalFiles = returned;
              }
              reviewSummary = reviewed.value.repaired
                ? `La revisión encontró y corrigió ${reviewed.value.issues.length || "varios"} error(es): ${reviewed.value.issues.join("; ")}`
                : "La revisión automática no detectó errores en los archivos revisados.";
            } else {
              reviewSummary = editing
                ? "La revisión devolvió archivos incompletos o rutas distintas. Se conservaron los cambios originales y todos los archivos anteriores."
                : "La revisión devolvió archivos incompletos o rutas distintas. Se conservaron los archivos generados sin aplicar esa respuesta.";
            }
          } else {
            reviewSummary = editing
              ? "La revisión automática no pudo completarse. Se conservaron los cambios y los archivos anteriores sin alterarlos."
              : "La revisión automática no pudo completarse. La web generada se conserva sin cambios.";
          }
        } catch (reviewError) {
          console.error("Kero review failed", reviewError);
          reviewSummary = editing
            ? "La revisión automática no pudo completarse. Se conservaron los cambios y los archivos anteriores sin alterarlos."
            : "La revisión automática no pudo completarse. La web generada se conserva sin cambios.";
        }
      } else {
        reviewSummary = editing
          ? "La edición se aplicó, pero sus archivos superan el límite de revisión automática. Los archivos no modificados se conservaron."
          : "La web es extensa; se omitió la segunda generación de revisión para evitar demoras. Se conservaron todos los archivos generados.";
      }

      // Produce a usable React wrapper, without claiming a native React rewrite.
      const reactStartedAt = Date.now();
      patchKero(turnId, { status: "react", reactStartedAt, files: finalFiles });
      await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      if (!editing) finalFiles = prepareReactExport(finalFiles, plan.name, iconRef.current);
      const reactSeconds = (Date.now() - reactStartedAt) / 1000;
      patchKero(turnId, { reactSeconds, files: finalFiles });

      // Descontar 1 crédito al completar la web
      const remaining = spendCredit();
      setCredits(remaining);
      if (remaining === 0) setShowQuotaBanner(true);

      // Fase de toques finales honesta y animada
      const touches = deriveTouches(finalFiles, result.value.touchNames);
      patchKero(turnId, { status: "finishing", touches, touchesShown: 1, summary: result.value.summary, reviewSummary });

      for (let i = 2; i <= touches.length; i++) {
        await new Promise((r) => setTimeout(r, 600));
        patchKero(turnId, { touchesShown: i });
      }
      await new Promise((r) => setTimeout(r, 500));

      patchKero(turnId, { status: "done", files: finalFiles, summary: `${result.value.summary} ${reviewSummary}`, reviewSummary, ...(editing ? { edited: true } : {}) });
      setPublishedUrl(null);
      setPublishError(null);
      setProject({ plan, files: finalFiles });
    } catch (error) {
      console.error("Kero build failed", error);
      patchKero(turnId, { status: "error", error: describeUnexpectedError(error, "creación de archivos") });
    }
  }

  useEffect(() => {
    if (!historyReady || busy) return;
    const all = turnsRef.current;
    const index = all.findIndex((turn) => turn.role === "kero" && turn.status === "paused" && turn.plan && turn.buildStarted && !resumeAttemptedRef.current.has(turn.id));
    if (index < 0) return;
    const interrupted = all[index];
    if (!interrupted || interrupted.role !== "kero" || !interrupted.plan) return;
    resumeAttemptedRef.current.add(interrupted.id);
    if (interrupted.pausedFrom === "finishing" && interrupted.files?.length) {
      patchKero(interrupted.id, { status: "done", touchesShown: interrupted.touches?.length ?? interrupted.touchesShown ?? 0, summary: interrupted.summary || "La web se terminó de crear." });
      setProject({ plan: interrupted.plan, files: interrupted.files });
      return;
    }
    const userTurn = all.slice(0, index).reverse().find((turn) => turn.role === "user");
    if (!userTurn || userTurn.role !== "user") return;
    const history = buildHistory(all.slice(0, index - 1).map((turn) => turn.role === "user" ? { role: "user" as const, text: turn.text } : { role: "kero" as const, text: [turn.reply, turn.summary, turn.error].filter(Boolean).join("\n") }));
    setBusy(true);
    void runBuild(interrupted.id, userTurn.text, history, interrupted.plan).finally(() => setBusy(false));
  }, [historyReady, turns, busy]);

  useEffect(() => {
    if (!historyReady) return;
    const persistWhenLeaving = () => persistCurrentConversation();
    const persistWhenHidden = () => { if (document.visibilityState === "hidden") persistCurrentConversation(); };
    window.addEventListener("pagehide", persistWhenLeaving);
    document.addEventListener("visibilitychange", persistWhenHidden);
    return () => { window.removeEventListener("pagehide", persistWhenLeaving); document.removeEventListener("visibilitychange", persistWhenHidden); };
  }, [historyReady, conversationId]);
  async function runTurn(prompt: string, image?: string, htmlContent?: string, htmlFileName?: string) {
    const userId = newId();
    const keroId = newId();
    const history = historyBefore(userId);
    setTurnsSynced((ts) => [
      ...ts,
      { id: userId, role: "user", text: prompt, ...(image ? { image } : {}), ...(htmlFileName ? { htmlFileName } : {}) },
      { id: keroId, role: "kero", status: htmlContent ? "reading" : "replying" },
    ]);
    setBusy(true);

    try {
      const previousIllustration = !image && isIllustrationEditRequest(prompt) && !/\b(web|sitio|página|pagina)\b/i.test(prompt)
        ? [...turnsRef.current].reverse().find((turn): turn is KeroTurn => turn.role === "kero" && turn.id !== keroId && Boolean(turn.illustration))?.illustration
        : undefined;
      if (!image && (isIllustrationRequest(prompt) || previousIllustration)) {
        patchKero(keroId, { status: "drawing" });
        const result = await illustrationFn({ data: {
          prompt,
          ...(previousIllustration ? { currentSvg: illustrationSvg(previousIllustration) } : {}),
        } });
        if (!result.ok) {
          patchKero(keroId, { status: "error", error: result.error });
          return;
        }
        const illustration = illustrationFromSvg(result.value.title, result.value.svg);
        if (!illustration) {
          patchKero(keroId, { status: "error", error: "El SVG recibido está incompleto o contiene elementos no permitidos. Puedes reintentarlo." });
          return;
        }
        patchKero(keroId, {
          status: "chat", illustration,
          reply: previousIllustration ? "He editado tu ilustración según el cambio solicitado." : "He creado una ilustración SVG original según tu petición. Puedes ampliarla, descargarla o pedirme cambios.",
        });
        return;
      }

      if (image && asksAboutAttachedImage(prompt)) {
        patchKero(keroId, { status: "thinking" });
        const imageParts = splitDataUrl(image);
        if (!imageParts) {
          patchKero(keroId, { status: "error", error: "No pude leer el formato de la imagen adjunta. Vuelve a seleccionarla." });
          return;
        }
        const visual = await visionFn({
          data: {
            prompt,
            history,
            ageGroup: status === "junior" ? "junior" : "adult",
            image: imageParts,
          },
        });
        if (!visual.ok) {
          patchKero(keroId, { status: "error", error: visual.error });
          return;
        }
        patchKero(keroId, { status: "chat", reply: visual.value.answer });
        return;
      }

      if (requestsWebSearch(prompt)) {
        patchKero(keroId, { status: "searching" });
        const searched = await webSearchFn({ data: { prompt, history } });
        if (!searched.ok) {
          patchKero(keroId, { status: "chat", reply: "No pude completar una búsqueda web verificable. " + searched.error });
          return;
        }
        patchKero(keroId, { status: "webResults", reply: searched.value.answer, webSources: searched.value.sources, webImages: searched.value.images, searchQueries: searched.value.queries });
        return;
      }

      const currentCredits = refreshCredits();
      setCredits(currentCredits);

      const reply = await replyFn({
        data: {
          prompt,
          history,
          hasImage: Boolean(image),
          ...(htmlContent ? { htmlContent } : {}),
          hasProject: Boolean(projectRef.current),
          credits: currentCredits,
          mode,
          ageGroup: status === "junior" ? "junior" : "adult",
        },
      });
      if (!reply.ok) {
        patchKero(keroId, { status: "error", error: reply.error });
        return;
      }
      if (reply.value.intent === "build" && mode === "chat") {
        patchKero(keroId, { status: "chat", reply: "Para crear o modificar una web, primero activa Build Mode desde el icono de herramientas que está junto al cuadro de mensaje. En Chat Mode puedo conversar y ayudarte a planificar, pero no iniciaré la construcción." });
        return;
      }
      if (reply.value.intent === "build" && currentCredits <= 0) {
        setShowQuotaBanner(true);
        patchKero(keroId, { status: "chat", reply: "Ahora mismo no tienes créditos disponibles para crear o modificar webs. Tus créditos diarios se renuevan a las 8:00 AM. Mientras tanto podemos seguir conversando y preparando la idea." });
        return;
      }
      if (reply.value.intent === "chat") {
        patchKero(keroId, { status: "chat", reply: reply.value.reply });
        return;
      }

      const requestedTimerSeconds = requestedBuildTimerSeconds(prompt);
      if (requestedTimerSeconds !== null) {
        patchKero(keroId, { status: "waiting", reply: reply.value.reply, timerDurationSeconds: requestedTimerSeconds });
        await new Promise((resolve) => setTimeout(resolve, 5000));
        const timerStartedAt = Date.now();
        patchKero(keroId, { status: "waiting", timerStartedAt });
        await new Promise((resolve) => setTimeout(resolve, requestedTimerSeconds * 1000));
      }

      patchKero(keroId, { status: "thinking", reply: reply.value.reply });
      const started = Date.now();
      const currentPlan = projectRef.current?.plan;
      const attachedImage = splitDataUrl(image);
      const planned = await planFn({
        data: {
          prompt,
          history,
          ...(htmlContent ? { htmlContent } : {}),
          ...(attachedImage ? { image: attachedImage } : {}),
          ...(currentPlan
            ? {
                currentPlan: {
                  name: currentPlan.name,
                  description: currentPlan.description,
                  features: currentPlan.features,
                  operation: currentPlan.operation,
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

      const plan = { ...planned.value, operation: projectRef.current?.files.length ? planned.value.operation : "create" as const };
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
      patchKero(keroId, { status: "error", error: describeUnexpectedError(error, "respuesta o planificación") });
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
    const failedTurn = all[index];
    const user = all[index - 1];
    if (!failedTurn || failedTurn.role !== "kero" || !user || user.role !== "user") return;

    // If file generation failed, keep the original prompt and plan and resume
    // directly at the build step instead of making the user start over.
    if (failedTurn.plan && failedTurn.buildStarted) {
      const history = buildHistory(
        all.slice(0, index - 1).map((t) =>
          t.role === "user"
            ? { role: "user" as const, text: t.text }
            : { role: "kero" as const, text: [t.reply, t.summary, t.error].filter(Boolean).join("\n") },
        ),
      );
      setTurnsSynced((ts) => ts.map((turn) => {
        if (turn.role !== "kero" || turn.id !== keroId) return turn;
        const { error: _error, touches: _touches, touchesShown: _shown, ...rest } = turn;
        return { ...rest, status: "building" };
      }));
      setBusy(true);
      void runBuild(keroId, user.text, history, failedTurn.plan).finally(() => setBusy(false));
      return;
    }

    // If the initial reply or planning step failed, retry that step while
    // retaining the conversation that came before this request.
    setTurnsSynced((ts) => ts.filter((t) => t.id !== keroId && t.id !== user.id));
    void runTurn(user.text, user.image);
  }

  async function handleSubmit(message: PromptInputMessage) {
    setComposerError(null);
    const text = message.text.trim().slice(0, MAX_MESSAGE_CHARS);
    if ((!text && !htmlFile) || busy || waitingSecrets) return;
    const image = message.files.find((f) => f.mediaType?.startsWith("image/"))?.url;
    if (image && !splitDataUrl(image)) {
      setComposerError("Esa imagen no se pudo leer. Prueba con un PNG, JPG, WEBP o GIF.");
      return;
    }
    let htmlContent: string | undefined;
    if (htmlFile) {
      try {
        const raw = await htmlFile.text();
        const limit = 120_000;
        htmlContent = raw.length > limit
          ? `${raw.slice(0, limit)}\n\n[Archivo recortado para el análisis: se enviaron los primeros ${limit.toLocaleString()} caracteres de ${raw.length.toLocaleString()}.]`
          : raw;
      } catch {
        setComposerError("No se pudo leer el archivo HTML. Inténtalo de nuevo.");
        return;
      }
    }
    const prompt = text || (htmlFile ? `Lee el archivo ${htmlFile.name} y dime qué contiene.` : "");
    const fileName = htmlFile?.name;
    setHtmlFile(null);
    void runTurn(prompt, image, htmlContent, fileName);
  }

  function resetChat() {
    startNewConversation();
  }

  function downloadProjectZip() {
    if (!project || project.files.length === 0) return;
    const contents = Object.fromEntries(project.files.map((file) => [file.path, strToU8(file.content)]));
    contents["index.html"] = strToU8(buildPreviewDoc(project.files, { iconDataUrl: icon, secrets: {} }));
    const zip = zipSync(contents);
    const blob = new Blob([new Uint8Array(zip)], { type: "application/zip" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${project.plan.name.toLowerCase().replace(/[^a-z0-9_-]/g, "-") || "kero-web"}.zip`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const secretRecord = useMemo(() => secretsToRecord(secrets), [secrets]);
  const building = turns.some((t) => t.role === "kero" && (t.status === "building" || t.status === "checking" || t.status === "react" || t.status === "finishing"));

  if (!status) {
    return <div className="min-h-screen bg-background" />;
  }

  if (showChef) return <KeroChef onBack={() => setShowChef(false)} />;

  return (
    <div className="flex h-dvh flex-col bg-background text-foreground">
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b px-3 py-2 sm:px-4">
        <div className="flex min-w-0 items-center gap-2">
          <Button asChild variant="ghost" size="icon" aria-label="Volver al inicio">
            <Link to="/inicio">
              <ArrowLeft />
            </Link>
          </Button>
          <KeroLogo eager className="h-8 w-8" />
          <span className="whitespace-nowrap font-display text-lg font-bold">Kero IA</span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button asChild variant="outline" size="sm" aria-label="Webs publicadas" title="Webs publicadas"><Link to="/community"><Globe className="h-4 w-4" /><span className="hidden sm:inline">Webs publicadas</span></Link></Button>
          <Button variant="secondary" size="sm" onClick={() => setShowChef(true)} aria-label="Abrir Kero Chef" className="border border-muted-foreground/10 bg-muted text-muted-foreground hover:bg-muted/80">
            <ChefHat className="h-4 w-4" /> Chef
          </Button>
          <div className="flex items-center gap-1 rounded-full border bg-muted/40 px-2.5 py-1 text-xs font-medium">
            <Coins className="h-3.5 w-3.5 text-primary" />
            <span>{credits}</span>
            <span className="text-muted-foreground">/110</span>
          </div>

          <SecretsDialog
            secrets={secrets}
            onAdd={(s) => setSecrets(mergeSecrets(secretsRef.current, [s]))}
            onRemove={(name) => setSecrets(secretsRef.current.filter((s) => s.name !== name))}
          />
          <Button variant="outline" size="sm" onClick={() => setShowHistory((open) => !open)} disabled={busy} aria-label="Ver historial">
            <HistoryIcon className="h-4 w-4" /> <span className="hidden sm:inline">Historial</span>
          </Button>
          <Button variant="outline" size="sm" onClick={resetChat} disabled={busy}>
            <Plus /> <span className="hidden sm:inline">Nueva conversación</span>
          </Button>
        </div>
      </header>

      {showQuotaBanner && (
        <div className="flex shrink-0 items-center justify-between gap-3 border-b bg-amber-500/10 px-4 py-2 text-xs text-amber-900 dark:text-amber-200">
          <span>
            No te quedan créditos para crear webs. Tus 20 créditos diarios se renovarán a las 8:00 AM ({nextResetText()}). Mientras tanto, puedes seguir charlando sobre tus ideas con Kero.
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
            "min-h-0 w-full flex-col border-r lg:flex lg:w-[520px] lg:shrink-0 xl:w-[600px] 2xl:w-[640px]",
            mobileView === "chat" ? "flex" : "hidden",
          )}
        >
          {showHistory && (
            <div className="max-h-56 shrink-0 overflow-y-auto border-b bg-muted/20 p-3">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Conversaciones guardadas</p>
                <button type="button" onClick={() => setShowHistory(false)} className="rounded p-1 text-muted-foreground hover:bg-muted" aria-label="Cerrar historial">
                  <X className="h-4 w-4" />
                </button>
              </div>
              {conversations.length === 0 ? (
                <p className="py-4 text-center text-xs text-muted-foreground">Todavía no hay conversaciones guardadas.</p>
              ) : (
                <div className="space-y-1">
                  {conversations.map((record) => (
                    <div key={record.id} className={cn("flex items-center gap-1 rounded-lg border px-2 py-1.5", record.id === conversationId ? "border-primary bg-primary/5" : "border-transparent bg-card")}>
                      <button type="button" onClick={() => openConversation(record)} className="min-w-0 flex-1 text-left">
                        <span className="block truncate text-sm font-medium">{record.title}</span>
                        <span className="block text-[11px] text-muted-foreground">{new Date(record.updatedAt).toLocaleString()}</span>
                      </button>
                      <button type="button" onClick={() => renameConversation(record)} className="rounded p-1.5 text-muted-foreground hover:bg-muted" aria-label="Cambiar nombre">
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button type="button" onClick={() => removeConversation(record)} className="rounded p-1.5 text-muted-foreground hover:bg-muted" aria-label="Eliminar conversación">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
          <Conversation className="min-h-0">
            <ConversationContent className="gap-6 px-5 py-7">
              {turns.length === 0 ? (
                <div className="flex flex-col items-center py-10 text-center">
                  <KeroLogo eager className="h-24 w-24" />
                  <h1 className="mt-4 text-2xl font-bold">Hola, soy Kero.</h1>
                  <p className="mt-2 max-w-xs text-sm text-muted-foreground">
                    Dime qué web o ilustración necesitas. Primero te respondo y después preparo el resultado.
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
                        {t.htmlFileName && <div className="mb-2 flex items-center gap-2 rounded-md border border-primary/25 bg-primary/5 px-2.5 py-2 text-xs"><FileCode2 className="h-4 w-4 text-primary" /><span className="truncate">{t.htmlFileName}</span><span className="ml-auto text-primary">HTML</span></div>}
                        <p className="whitespace-pre-wrap">{t.text}</p>
                      </MessageContent>
                    </Message>
                  ) : (
                    <KeroTurnView
                      key={t.id}
                      turn={t}
                      onPublish={() => void handlePublish()}
                      canPublish={Boolean(project && !building && !publishedUrl)}
                      publishing={publishing}
                      publishedUrl={publishedUrl}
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

          <div className="shrink-0 border-t bg-background p-4">
            <input ref={htmlFileInputRef} type="file" accept=".html,.htm,text/html" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (!file) return; const isHtml = /\.html?$/i.test(file.name) || file.type === "text/html"; if (!isHtml) { setComposerError("Solo se aceptan archivos HTML (.html o .htm)."); return; } if (file.size > 15 * 1024 * 1024) { setComposerError("El archivo supera el máximo de 15 MB. Elige uno más pequeño."); return; } setComposerError(null); setHtmlFile(file); }} />
            {htmlFile && <div className="mb-2 flex items-center gap-2 rounded-lg border border-primary/25 bg-primary/5 px-3 py-2 text-xs"><FileCode2 className="h-5 w-5 shrink-0 text-primary" /><span className="min-w-0 flex-1 truncate">{htmlFile.name}</span><span className="text-muted-foreground">{(htmlFile.size / (1024 * 1024)).toFixed(2)} MB</span><button type="button" onClick={() => setHtmlFile(null)} className="rounded p-1 hover:bg-muted" aria-label="Quitar archivo HTML"><X className="h-4 w-4" /></button></div>}
            <PromptInputProvider>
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
                  placeholder={waitingSecrets ? "Responde primero a la tarjeta de claves…" : "Pídele a Kero una web o una ilustración…"}
                  disabled={waitingSecrets}
                />
                <PromptInputFooter>
                  <PromptInputTools>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <PromptInputButton type="button" disabled={busy || waitingSecrets} aria-label="Seleccionar modo de Kero" title={`Modo actual: ${mode === "build" ? "Build Mode" : "Chat Mode"}`}>
                          <Wrench className="h-4 w-4 text-primary" />
                        </PromptInputButton>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start" side="top" className="w-52">
                        <DropdownMenuLabel>Modo de Kero</DropdownMenuLabel>
                        <DropdownMenuRadioGroup value={mode} onValueChange={(value) => setMode(value as "build" | "chat")}>
                          <DropdownMenuRadioItem value="build"><span className="font-medium">Build Mode</span></DropdownMenuRadioItem>
                          <DropdownMenuRadioItem value="chat"><span className="font-medium">Chat Mode</span></DropdownMenuRadioItem>
                        </DropdownMenuRadioGroup>
                      </DropdownMenuContent>
                    </DropdownMenu>
                    <PromptInputButton type="button" onClick={() => htmlFileInputRef.current?.click()} disabled={busy || waitingSecrets} aria-label="Adjuntar archivo HTML" title="Adjuntar archivo HTML"><FileCode2 className="h-4 w-4 text-primary" /></PromptInputButton>
                    <VoiceInputButton disabled={busy || waitingSecrets} onError={setComposerError} />
                    <AttachButton disabled={busy || waitingSecrets} />
                  </PromptInputTools>
                  <PromptInputSubmit status={busy ? "submitted" : "ready"} disabled={busy || waitingSecrets} />
                </PromptInputFooter>
              </PromptInput>
  
            </PromptInputProvider>
            {composerError && <p className="mt-2 text-xs text-destructive">{composerError}</p>}
            <p className="mt-2 text-center text-[11px] text-muted-foreground">
Usa el botón + para adjuntar una imagen y preguntarle a Qwen Vision qué aparece. El botón azul adjunta archivos HTML.
            </p>
          </div>
        </section>

        <section className={cn("min-h-0 flex-1 lg:block", mobileView === "preview" ? "block" : "hidden")}>
          {publishError && <p role="alert" className="absolute bottom-20 right-4 z-20 max-w-sm rounded-lg border border-destructive/30 bg-background p-3 text-xs text-destructive shadow-lg">{publishError}</p>}
          <PreviewPanel
            name={project?.plan.name ?? null}
            files={project?.files ?? []}
            iconDataUrl={icon}
            secrets={secretRecord}
            building={building}
            onPublish={() => void handlePublish()}
            publishing={publishing}
            publishedUrl={publishedUrl}
          />
        </section>
      </div>
    </div>
  );
}

function VoiceInputButton({ disabled, onError }: { disabled?: boolean; onError: (message: string) => void }) {
  const { textInput } = usePromptInputController();
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<{ lang: string; continuous: boolean; start: () => void; stop: () => void; abort: () => void; onresult: ((event: { results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }> }) => void) | null; onerror: ((event: { error: string }) => void) | null; onend: (() => void) | null } | null>(null);

  useEffect(() => () => {
    recognitionRef.current?.abort();
    recognitionRef.current = null;
  }, []);

  function toggleListening() {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const speechWindow = window as typeof window & {
      SpeechRecognition?: new () => NonNullable<typeof recognitionRef.current>;
      webkitSpeechRecognition?: new () => NonNullable<typeof recognitionRef.current>;
    };
    const Recognition = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;
    if (!Recognition) {
      onError("Este navegador no admite dictado por voz. Prueba con Chrome.");
      return;
    }
    onError("");
    const recognition = new Recognition();
    recognition.lang = "es-PE";
    recognition.continuous = false;
    recognition.onresult = (event) => {
      const transcript = Array.from(event.results).map((result) => result[0].transcript).join(" ").trim();
      if (transcript) textInput.setInput(transcript);
    };
    recognition.onerror = (event) => {
      setListening(false);
      onError(event.error === "not-allowed"
        ? "No se concedió permiso para usar el micrófono. Actívalo en los permisos del navegador."
        : "No se pudo reconocer la voz. Comprueba el micrófono e inténtalo otra vez.");
    };
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    try {
      recognition.start();
      setListening(true);
    } catch {
      setListening(false);
      onError("No se pudo iniciar el micrófono. Inténtalo otra vez.");
    }
  }

  return (
    <PromptInputButton
      type="button"
      onClick={toggleListening}
      disabled={disabled}
      aria-label={listening ? "Detener dictado por voz" : "Dictar mensaje por voz"}
      title={listening ? "Detener dictado" : "Hablar con el micrófono"}
      className={listening ? "bg-primary text-primary-foreground hover:bg-primary/90" : ""}
    >
      <Mic className={cn("h-4 w-4", listening ? "text-primary-foreground" : "text-primary")} />
    </PromptInputButton>
  );
}

function AttachButton({ disabled }: { disabled?: boolean }) {
    const { openFileDialog } = usePromptInputAttachments();
  return (
    <PromptInputButton type="button" onClick={openFileDialog} disabled={disabled} aria-label="Adjuntar imagen" title="Adjuntar imagen para analizar con Qwen Vision">
      <Plus className="h-4 w-4" />
    </PromptInputButton>
  );
}

function AttachmentPreview() {
  const { files, remove } = usePromptInputAttachments();
  const file = files[0];
  if (!file) return null;
  return (
    <PromptInputHeader>
      <div className="flex items-center gap-2 rounded-md border bg-background/80 p-1.5 text-xs">
        {file.url ? (
          <img src={file.url} alt={file.filename ?? "Adjunto"} className="h-10 w-10 rounded object-cover" />
        ) : (
          <div className="h-10 w-10 rounded bg-muted" />
        )}
        <span className="max-w-[160px] truncate text-muted-foreground">{file.filename ?? "icono"}</span>
        <button
          type="button"
          onClick={() => remove(file.id)}
          className="ml-auto rounded p-1 hover:bg-muted"
          aria-label="Quitar icono"
        >
          <X className="h-3 w-3" />
        </button>
      </div>
    </PromptInputHeader>
  );
}

