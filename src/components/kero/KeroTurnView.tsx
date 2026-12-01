import { AlertTriangle, Check, CircleX, ExternalLink, FileCode2, Image as ImageIcon, Pencil, RotateCcw, Search, Timer, ThumbsDown, ThumbsUp } from "lucide-react";

import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { Tool, ToolContent, ToolHeader, ToolInput } from "@/components/ai-elements/tool";
import { KeroLogo } from "@/components/KeroLogo";
import complexLogo from "@/assets/kero-logo-complex.png";
import { Button } from "@/components/ui/button";
import type { KeroPlan } from "@/lib/kero.functions";
import { buildPreviewDoc, type KeroFile } from "@/lib/kero-preview";
import type { KeroSecret } from "@/lib/kero-secrets";

import type { KeroTouch } from "@/lib/kero-touches";
import { useEffect, useMemo, useState } from "react";

import { FinishingTouches } from "./FinishingTouches";
import { SecretsCard } from "./SecretsCard";
import { IllustrationView } from "./IllustrationView";

export type KeroTurn = {
  id: string;
  role: "kero";
  status: "reading" | "replying" | "drawing" | "chat" | "searching" | "webResults" | "thinking" | "waiting" | "secrets" | "building" | "checking" | "react" | "finishing" | "done" | "paused" | "error";
  pausedFrom?: KeroTurn["status"];
  reply?: string;
  plan?: KeroPlan;
  thoughtSeconds?: number;
  reactStartedAt?: number;
  reactSeconds?: number;
  secretsResult?: "saved" | "skipped";
  buildStarted?: boolean;
  edited?: boolean;
  files?: KeroFile[];
  touches?: KeroTouch[];
  touchesShown?: number;
  summary?: string;
  error?: string;
  illustration?: { title: string; dataUrl: string };
  timerDurationSeconds?: number;
  timerStartedAt?: number;
  reviewSummary?: string;
  webSources?: { title: string; uri: string; domain: string }[];
  webImages?: { url: string; title: string; author: string; license: string; licenseUrl: string; sourceUrl: string }[];
  searchQueries?: string[];
};

export function KeroWorking({ label, file }: { label: string; file?: boolean }) {
  return (
    <div className="flex items-center gap-2.5 py-1">
      <span className="relative inline-flex"><KeroLogo className="h-7 w-7 animate-pulse" />{file && <FileCode2 className="absolute -bottom-1 -right-1 h-4 w-4 rounded-sm bg-background p-0.5 text-primary" />}</span>
      <Shimmer as="span" className="text-sm font-medium">
        {label}
      </Shimmer>
    </div>
  );
}

function KeroComplexWorking() {
  return (
    <div className="flex items-center gap-2.5 py-1">
      <img src={complexLogo} alt="Kero en modo Complex code" width={28} height={28} className="h-7 w-7 animate-pulse object-contain" />
      <span className="rounded-sm bg-primary px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-primary-foreground">
        Complex code
      </span>
      <Shimmer as="span" className="text-sm font-medium">
        Kero está haciendo los archivos…
      </Shimmer>
    </div>
  );
}

function KeroCanvasGenerating({ editing = false }: { editing?: boolean }) {
  return (
    <div className="kero-canvas-status" role="status" aria-live="polite">
      <span className="kero-canvas-mark" aria-hidden="true">
        <KeroLogo className="h-11 w-11" eager />
        <span className="kero-canvas-image-badge"><ImageIcon className="h-3.5 w-3.5" /></span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{editing ? "Editando tu web" : "Generando canvas"}</span>
        <span className="block text-xs text-muted-foreground">{editing ? "Kero está actualizando la misma web y conservando lo demás…" : "Kero está construyendo la web según tu petición…"}</span>
      </span>
      <span className="kero-canvas-dots" aria-hidden="true"><i /><i /><i /></span>
    </div>
  );
}

function KeroStreamingResponse({ text, illuminated = false }: { text: string; illuminated?: boolean }) {
  const [visibleCount, setVisibleCount] = useState(0);
  const [complete, setComplete] = useState(false);

  useEffect(() => {
    let index = 0;
    let timeout: number | undefined;
    let cancelled = false;
    setVisibleCount(0);
    setComplete(false);

    const revealNext = () => {
      if (cancelled) return;
      index += 1;
      setVisibleCount(index);
      if (index >= text.length) {
        setComplete(true);
        return;
      }
      const previous = text[index - 1];
      const pause = /[.!?…,:;]/.test(previous ?? "") ? 260 : 38;
      timeout = window.setTimeout(revealNext, pause);
    };

    timeout = window.setTimeout(revealNext, 180);
    return () => {
      cancelled = true;
      if (timeout !== undefined) window.clearTimeout(timeout);
    };
  }, [text]);

  return (
    <div className={`${!complete ? "kero-response-shimmer " : ""}${illuminated ? "kero-response-lit" : ""}`}>
      <MessageResponse
        className="kero-markdown-response"
        components={{
          th: ({ children, ...props }) => (
            <th
              {...props}
              style={{
                ...props.style,
                color: "#2563eb",
                WebkitTextFillColor: "#2563eb",
                fontWeight: 700,
              }}
            >
              {children}
            </th>
          ),
          td: ({ children, ...props }) => (
            <td
              {...props}
              style={{
                ...props.style,
                color: "#2563eb",
                WebkitTextFillColor: "#2563eb",
              }}
            >
              {children}
            </td>
          ),
        }}
      >
        {text.slice(0, visibleCount)}
      </MessageResponse>
    </div>
  );
}

export function KeroTurnView({
  turn,
  onSaveSecrets,
  onSkipSecrets,
  onRetry,
  onPublish,
  canPublish = false,
  publishing = false,
  publishedUrl = null,
}: {
  turn: KeroTurn;
  onPublish?: () => void;
  canPublish?: boolean;
  publishing?: boolean;
  publishedUrl?: string | null;
  onSaveSecrets: (secrets: KeroSecret[]) => void;
  onSkipSecrets: () => void;
  onRetry: () => void;
}) {
  const { plan, status } = turn;
  const previewDoc = useMemo(
    () => (turn.files?.length ? buildPreviewDoc(turn.files) : ""),
    [turn.files],
  );
  const [previewWatermarkVisible, setPreviewWatermarkVisible] = useState(() => {
    if (typeof window === "undefined") return true;
    try {
      return window.localStorage.getItem("kero-preview-watermark-hidden-v1") !== "true";
    } catch {
      return true;
    }
  });
  function hidePreviewWatermark() {
    setPreviewWatermarkVisible(false);
    try {
      window.localStorage.setItem("kero-preview-watermark-hidden-v1", "true");
    } catch {
      // Keep it hidden for this session if persistent storage is unavailable.
    }
  }
  const [now, setNow] = useState(Date.now());
  const [feedback, setFeedback] = useState<"like" | "dislike" | null>(() => {
    if (typeof window === "undefined") return null;
    try {
      const saved = window.localStorage.getItem(`kero-feedback:${turn.id}`);
      return saved === "like" || saved === "dislike" ? saved : null;
    } catch {
      return null;
    }
  });
  function chooseFeedback(value: "like" | "dislike") {
    const next = feedback === value ? null : value;
    setFeedback(next);
    try {
      if (next) window.localStorage.setItem(`kero-feedback:${turn.id}`, next);
      else window.localStorage.removeItem(`kero-feedback:${turn.id}`);
    } catch {
      // Feedback remains active for this view even if browser storage is unavailable.
    }
  }
  useEffect(() => {
    if (status !== "react" && (status !== "waiting" || !turn.timerStartedAt)) return;
    const interval = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(interval);
  }, [status, turn.timerStartedAt]);
  const remainingSeconds = turn.timerStartedAt && turn.timerDurationSeconds
    ? Math.max(0, Math.ceil((turn.timerStartedAt + turn.timerDurationSeconds * 1000 - now) / 1000))
    : turn.timerDurationSeconds ?? 0;
  const timerLabel = remainingSeconds >= 60
    ? `${Math.floor(remainingSeconds / 60)} min ${remainingSeconds % 60} s`
    : `${remainingSeconds} s`;
  const toolStarted = Boolean(plan && turn.buildStarted);
  const toolState = status === "building" ? "input-available" : status === "error" ? "output-error" : "output-available";

  return (
    <Message from="assistant">
      <div className="flex items-center gap-2">
        <KeroLogo className="h-6 w-6" />
        <span className="font-display text-sm font-bold">Kero</span>
      </div>
      <MessageContent className="w-full gap-4 pl-8">
        {status === "drawing" && <KeroWorking label="Kero está dibujando tu ilustración SVG…" />}
        {status === "reading" && <KeroWorking label="Leyendo tu archivo HTML…" file />}
        {status === "searching" && (
          <div className="kero-search-glow flex items-center gap-3 rounded-xl border bg-card px-3 py-3 shadow-card" role="status" aria-live="polite">
            <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10">
              <KeroLogo className="h-8 w-8 animate-pulse" />
              <Search className="absolute -bottom-1 -right-1 h-4 w-4 rounded-full border border-background bg-card p-0.5 text-primary" strokeWidth={2.5} />
            </span>
            <div className="min-w-0 flex-1"><p className="text-sm font-semibold">Buscando en la web…</p><p className="text-xs text-muted-foreground">Consultando fuentes verificables e imágenes con licencia abierta.</p></div>
            <span className="h-2 w-2 animate-pulse rounded-full bg-primary" />
          </div>
        )}
        {status === "thinking" && <KeroWorking label="Kero está pensando…" />}
        {status === "building" && (
          <div className="space-y-3">
            {plan?.complex && <KeroComplexWorking />}
            <KeroCanvasGenerating editing={plan?.operation === "edit"} />
          </div>
        )}
        {status === "checking" && (
          <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-3 text-sm">
            <CircleX className="h-5 w-5 shrink-0 text-destructive" />
            <KeroWorking label="Buscando errores y corrigiendo el código…" />
          </div>
        )}
        {(status === "react" || turn.reactSeconds !== undefined) && (
          <div className="flex flex-wrap items-center gap-3 rounded-lg border bg-muted/40 px-3 py-3" role="status">
            <KeroLogo className={status === "react" ? "kero-ghost h-8 w-8 shrink-0" : "h-8 w-8 shrink-0"} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">{status === "react" ? "Haciendo la exportación React y JSX…" : "Exportación React y JSX lista"}</p>
              <p className="text-xs text-muted-foreground">react/KeroSite.jsx · Vista aislada</p>
            </div>
            <span className="font-mono text-xs tabular-nums text-muted-foreground">{(turn.reactSeconds ?? Math.max(0, (now - (turn.reactStartedAt ?? now)) / 1000)).toFixed(2)} s</span>
          </div>
        )}
        {turn.touches && turn.touches.length > 0 && (
          <FinishingTouches touches={turn.touches} shown={turn.touchesShown ?? 0} done={status !== "finishing"} />
        )}
        {status === "waiting" && turn.timerDurationSeconds !== undefined && turn.timerStartedAt !== undefined && (
          <div className="flex items-center gap-3 rounded-xl border bg-card p-4 shadow-card animate-in fade-in slide-in-from-bottom-2 duration-500">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Timer className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">Kero empezará a crear tu web cuando termine</p>
              <p className="text-xs text-muted-foreground">"Temporizador en marcha"</p>
            </div>
            <span className="font-mono text-xl font-bold tabular-nums">{timerLabel}</span>
          </div>
        )}
        {turn.webImages && turn.webImages.length > 0 && (
          <section className="space-y-3 rounded-xl border bg-card p-3 shadow-card">
            <p className="text-sm font-semibold">Imágenes de Wikimedia Commons con licencia abierta</p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {turn.webImages.map((image) => (
                <article key={image.url} className="min-w-0 overflow-hidden rounded-lg border bg-background">
                  <a href={image.sourceUrl} target="_blank" rel="noreferrer" className="block">
                    <img src={image.url} alt={image.title} loading="lazy" className="aspect-[4/3] w-full object-cover" />
                  </a>
                  <div className="space-y-1 p-2">
                    <p className="line-clamp-2 text-xs font-medium">{image.title}</p>
                    <p className="text-[11px] text-muted-foreground">Autor: {image.author}</p>
                    <a href={image.licenseUrl} target="_blank" rel="noreferrer" className="text-[11px] text-primary underline underline-offset-2">{image.license}</a>
                    <a href={image.sourceUrl} target="_blank" rel="noreferrer" className="block text-[11px] text-muted-foreground underline underline-offset-2">Ver original</a>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}
        {turn.webSources && turn.webSources.length > 0 && (
          <section className="space-y-2 rounded-xl border bg-card p-3 shadow-card">
            <div className="flex items-center gap-2"><KeroLogo className="h-5 w-5" /><p className="text-sm font-semibold">Resultados de la web</p><span className="ml-auto text-xs text-muted-foreground">{turn.webSources.length} fuentes</span></div>
            {turn.searchQueries && turn.searchQueries.length > 0 && <p className="text-xs text-muted-foreground">Búsqueda: {turn.searchQueries.join(" · ")}</p>}
            <div className="grid gap-2">
              {turn.webSources.map((source) => (
                <a key={source.uri} href={source.uri} target="_blank" rel="noreferrer" className="group flex min-w-0 items-center gap-2 rounded-lg border bg-background px-3 py-2 transition-colors hover:border-primary/50 hover:bg-muted/40">
                  <KeroLogo className="h-5 w-5 shrink-0" />
                  <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{source.title}</span><span className="block truncate text-xs text-muted-foreground">{source.domain}</span></span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted-foreground group-hover:text-primary" />
                </a>
              ))}
            </div>
          </section>
        )}
        {status === "replying" && !turn.reply ? (
          <KeroWorking label="Kero está escribiendo…" />
        ) : (
          turn.reply && <KeroStreamingResponse text={turn.reply} illuminated={status === "building"} />
        )}
        {turn.reply && (
          <div className="flex items-center gap-2 pt-1" aria-label="Valorar respuesta de Kero">
            <button
              type="button"
              onClick={() => chooseFeedback("like")}
              aria-label="Me gustó esta respuesta"
              aria-pressed={feedback === "like"}
              title="Me gustó"
              className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors hover:bg-pink-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-500 ${feedback === "like" ? "bg-pink-500/15 text-pink-500" : "text-muted-foreground"}`}
            >
              <ThumbsUp className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => chooseFeedback("dislike")}
              aria-label="No me gustó esta respuesta"
              aria-pressed={feedback === "dislike"}
              title="No me gustó"
              className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors hover:bg-blue-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${feedback === "dislike" ? "bg-blue-500/15 text-blue-500" : "text-muted-foreground"}`}
            >
              <ThumbsDown className="h-4 w-4" />
            </button>
          </div>
        )}

        {plan && (
          <div className="space-y-2">
            {turn.thoughtSeconds !== undefined && (
              <p className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                Pensó durante {turn.thoughtSeconds} s
              </p>
            )}
            <div className="flex justify-end">
              {turn.status === "done" && onPublish && (
                <Button size="sm" variant="outline" onClick={onPublish} disabled={!canPublish || publishing} className="h-6 border-muted-foreground/20 bg-muted/60 px-2 text-[10px] font-medium text-muted-foreground shadow-none hover:bg-muted">
                  {publishing ? "Publicando…" : publishedUrl ? "Publicada" : "Publicar"}
                </Button>
              )}
            </div>
            <div className="rounded-lg border bg-card p-4 shadow-card">
              <p className="font-mono text-[11px] uppercase tracking-wider text-primary">Plan</p>
              <h3 className="mt-1 font-display text-lg font-bold">{plan.name}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{plan.description}</p>
              <ul className="mt-3 space-y-1.5 text-sm">
                {plan.features.map((f) => (
                  <li key={f} className="flex gap-2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    {f}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {status === "secrets" && plan && (
          <SecretsCard requests={plan.secretsNeeded} onSave={onSaveSecrets} onSkip={onSkipSecrets} />
        )}
        {turn.secretsResult && (
          <p className="text-xs text-muted-foreground">
            {turn.secretsResult === "saved"
              ? "Claves guardadas como secretos. Kero decidirá cuándo usarlas."
              : "Seguimos sin clave: la web mostrará un aviso donde haría falta."}
          </p>
        )}

        {toolStarted && plan && (
          <div className="space-y-3">
            <Tool defaultOpen={false} className="mb-0 bg-card">
              <ToolHeader type="dynamic-tool" toolName={plan.toolName} title={plan.toolPhrase} state={toolState} />
              <ToolContent>
                <ToolInput input={{ herramienta: plan.toolName, web: plan.name, puntos: plan.features }} />
              </ToolContent>
            </Tool>

            {turn.files && turn.files.length > 0 && (
              <ul className="divide-y overflow-hidden rounded-lg border bg-card">
                {turn.files.map((f) => (
                  <li key={f.path} className="flex items-center justify-between gap-3 px-3 py-2">
                    <span className="flex min-w-0 items-center gap-2 font-mono text-xs">
                      <FileCode2 className="h-3.5 w-3.5 shrink-0 text-primary" />
                      <span className="truncate">{f.path}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-primary">
                      <Check className="h-3.5 w-3.5" /> listo
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {status === "paused" && (
          <div className="flex flex-col gap-2 rounded-lg border bg-muted px-3 py-2 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
            <p>
              {turn.buildStarted
                ? "La página se cerró mientras Kero trabajaba. La tarea se reanudará al volver a esta conversación."
                : "Esta tarea se interrumpió antes de terminar la respuesta inicial. Puedes reintentarla."}
            </p>
            {!turn.buildStarted && (
              <Button size="sm" variant="outline" onClick={onRetry} className="shrink-0">
                <RotateCcw /> Reintentar
              </Button>
            )}
          </div>
        )}

        {turn.illustration && <IllustrationView illustration={turn.illustration} />}

        {(turn.buildStarted || Boolean(turn.files?.length)) && (
          <section className="w-full min-w-0 space-y-2 rounded-xl border bg-card p-3 shadow-card">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm font-semibold">Vista previa de tu web</p>
              </div>
              <span className="shrink-0 rounded-md bg-primary/10 px-2 py-1 text-[11px] font-medium text-primary">Web real</span>
            </div>
            <div className="h-[280px] w-full overflow-hidden rounded-lg border bg-background sm:h-[360px]">
              {previewDoc ? (
                <iframe
                  title={`Miniatura de ${plan?.name ?? "tu web"}`}
                  srcDoc={previewDoc}
                  sandbox="allow-scripts allow-forms allow-popups allow-modals"
                  loading="lazy"
                  className="h-full w-full bg-white"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-muted/20" aria-label="Vista previa vacía">
                  <KeroLogo className="h-20 w-20" eager />
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={hidePreviewWatermark}
              aria-label="Ocultar marca decorativa KERO"
              title="Ocultar"
              tabIndex={previewWatermarkVisible ? 0 : -1}
              className={`mx-auto block overflow-hidden text-2xl font-black tracking-[0.32em] text-muted-foreground/35 transition-all duration-500 ease-out hover:text-muted-foreground/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-md ${previewWatermarkVisible ? "mt-2 max-h-10 translate-y-0 opacity-100" : "pointer-events-none mt-0 max-h-0 translate-y-2 opacity-0"}`}
            >
              KERO
            </button>
          </section>
        )}

        {turn.edited && status === "done" && <div className="flex items-center gap-1.5 text-xs font-medium text-primary"><Pencil className="h-3.5 w-3.5" />Editado</div>}
        {turn.summary && status !== "finishing" && <MessageResponse>{turn.summary}</MessageResponse>}

        {status === "error" && turn.error && (
          <div className="flex flex-col gap-3 rounded-lg border border-destructive/40 bg-destructive/5 p-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-start gap-2 text-sm text-destructive">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              {turn.error}
            </p>
            <Button size="sm" variant="outline" onClick={onRetry} className="shrink-0">
              <RotateCcw /> Reintentar creación
            </Button>
          </div>
        )}
      </MessageContent>
    </Message>
  );
}
