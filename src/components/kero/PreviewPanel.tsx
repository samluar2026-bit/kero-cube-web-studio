import { useMemo, useState } from "react";
import { Check, Code2, Download, ExternalLink, Eye, FileCode2, Globe, RotateCw } from "lucide-react";

import { CodeBlock } from "@/components/ai-elements/code-block";
import { KeroLogo } from "@/components/KeroLogo";
import { Button } from "@/components/ui/button";
import { buildPreviewDoc, type KeroFile } from "@/lib/kero-preview";
import { cn } from "@/lib/utils";

function languageFor(path: string): "html" | "css" | "javascript" | "jsx" {
  if (path.endsWith(".jsx")) return "jsx";
  if (path.endsWith(".css")) return "css";
  if (path.endsWith(".js")) return "javascript";
  return "html";
}

export function PreviewPanel({
  name,
  files,
  iconDataUrl,
  secrets,
  building,
  onPublish,
  publishing = false,
  publishedUrl = null,
}: {
  name: string | null;
  files: KeroFile[];
  iconDataUrl: string | null;
  secrets: Record<string, string>;
  building: boolean;
  onPublish?: () => void;
  publishing?: boolean;
  publishedUrl?: string | null;
}) {
  const [view, setView] = useState<"preview" | "code">("preview");
  const [selected, setSelected] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const doc = useMemo(() => buildPreviewDoc(files, { iconDataUrl, secrets }), [files, iconDataUrl, secrets]);
  const current = files.find((f) => f.path === selected) ?? files[0];

  function downloadHtml() {
    if (!doc) return;
    const blob = new Blob([doc], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${(name ?? "kero-web").toLowerCase().replace(/[^a-z0-9_-]/g, "-") || "kero-web"}.html`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function openInTab() {
    const url = URL.createObjectURL(new Blob([doc], { type: "text/html" }));
    window.open(url, "_blank", "noopener");
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-secondary/40">
      <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b bg-background px-3">
        <div className="flex items-center gap-1 rounded-md bg-muted p-0.5">
          <button
            type="button"
            onClick={() => setView("preview")}
            className={cn(
              "flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors",
              view === "preview" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground",
            )}
          >
            <Eye className="h-3.5 w-3.5" /> Vista previa
          </button>
          <button
            type="button"
            onClick={() => setView("code")}
            className={cn(
              "flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors",
              view === "code" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground",
            )}
          >
            <Code2 className="h-3.5 w-3.5" /> Archivos
          </button>
          <Button
            variant="outline"
            size="sm"
            onClick={downloadHtml}
            disabled={!doc || building}
            title="Descargar tu web HTML"
            aria-label="Descargar tu web HTML"
            className="border-muted-foreground/20 bg-muted text-muted-foreground hover:bg-muted/80"
          >
            <Download className="mr-1 h-4 w-4" /> Descargar
          </Button>
        </div>
        <p className="hidden truncate text-sm font-medium sm:block">{name ?? "Sin web todavía"}</p>
        <div className="flex items-center gap-1">
          {onPublish && files.length > 0 && !building && (
            <Button size="sm" onClick={onPublish} disabled={publishing || Boolean(publishedUrl)} className="bg-primary text-primary-foreground hover:bg-primary/90">
              {publishedUrl ? <Check className="mr-1 h-4 w-4" /> : <Globe className="mr-1 h-4 w-4" />}
              {publishing ? "Publicando…" : publishedUrl ? "Publicado" : "Publicar"}
            </Button>
          )}
          {publishedUrl && <a href={publishedUrl} target="_blank" rel="noopener noreferrer" className="hidden text-xs font-medium text-primary underline sm:inline">Abrir enlace</a>}
          <Button
            variant="ghost"
            size="icon"
            aria-label="Recargar vista previa"
            disabled={!doc}
            onClick={() => setReloadKey((k) => k + 1)}
          >
            <RotateCw />
          </Button>
          <Button variant="ghost" size="icon" aria-label="Abrir en otra pestaña" disabled={!doc} onClick={openInTab}>
            <ExternalLink />
          </Button>
        </div>
      </div>

      {!doc ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
          <KeroLogo className={cn("h-20 w-20", building && "animate-pulse")} />
          <p className="font-display text-lg font-bold">
            {building ? "Kero está preparando tu web…" : "Aquí verás tu web"}
          </p>
          <p className="max-w-xs text-sm text-muted-foreground">
            Pídele a Kero una web en el chat y la vista previa aparecerá en este lado.
          </p>
        </div>
      ) : view === "preview" ? (
        <div className="min-h-0 flex-1 p-3">
          <iframe
            key={reloadKey}
            title={`Vista previa de ${name ?? "tu web"}`}
            srcDoc={doc}
            sandbox="allow-scripts allow-forms allow-popups allow-modals"
            className="h-full w-full rounded-lg border bg-card shadow-card"
          />
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-3 p-3 md:flex-row">
          <ul className="flex shrink-0 gap-1 overflow-x-auto md:w-44 md:flex-col">
            {files.map((f) => (
              <li key={f.path}>
                <button
                  type="button"
                  onClick={() => setSelected(f.path)}
                  className={cn(
                    "flex w-full items-center gap-2 whitespace-nowrap rounded-md px-2.5 py-1.5 text-left font-mono text-xs transition-colors",
                    current?.path === f.path ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:bg-background/60",
                  )}
                >
                  <FileCode2 className="h-3.5 w-3.5 shrink-0" /> {f.path}
                </button>
              </li>
            ))}
          </ul>
          {current && (
            <div className="min-h-0 min-w-0 flex-1 overflow-auto rounded-lg">
              <CodeBlock code={current.content} language={languageFor(current.path)} showLineNumbers />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
