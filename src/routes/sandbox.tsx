import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  ArrowLeft, Blocks, Braces, Check, ChevronRight, Code2, Download, FileCode2,
  FileJson, FileType2, Folder, Play, Plus, RefreshCw, Smartphone,
  Monitor, Terminal, Zap
} from "lucide-react";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/sandbox")({
  head: () => ({
    meta: [
      { title: "Kero Sandbox — React Studio" },
      { name: "description", content: "Laboratorio de proyectos React y TypeScript de Kero." },
      { property: "og:title", content: "Kero Sandbox — React Studio" },
      { property: "og:description", content: "Laboratorio de proyectos React y TypeScript de Kero." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ReactSandbox,
});

type FileName = "App.tsx" | "styles.css" | "package.json" | "tsconfig.json";
type ProjectFiles = Record<FileName, string>;

const starterFiles: ProjectFiles = {
  "App.tsx": `const { useState } = React;

type CounterProps = {
  label: string;
};

function Counter({ label }: CounterProps) {
  const [count, setCount] = useState(0);

  return (
    <section className="counter-card">
      <span className="eyebrow">REACT + TYPESCRIPT</span>
      <h1>{label}</h1>
      <p>Tu primer componente React ya está funcionando.</p>
      <div className="counter-row">
        <button className="counter-button" onClick={() => setCount((value) => value - 1)}>−</button>
        <strong>{count}</strong>
        <button className="counter-button" onClick={() => setCount((value) => value + 1)}>+</button>
      </div>
      <small>Componente con estado usando useState</small>
    </section>
  );
}

function App() {
  return (
    <main className="app-shell">
      <div className="app-mark"><span>✦</span> KERO LAB</div>
      <Counter label="Hola, React." />
    </main>
  );
}`,
  "styles.css": `* { box-sizing: border-box; }
body {
  margin: 0;
  min-height: 100vh;
  font-family: Inter, ui-sans-serif, system-ui, sans-serif;
  color: #14233d;
  background: linear-gradient(145deg, #f7faff, #eaf2ff);
}
.app-shell {
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: 32px;
}
.app-mark {
  position: absolute;
  top: 24px;
  left: 28px;
  color: #1757c9;
  font-size: 12px;
  font-weight: 800;
  letter-spacing: .18em;
}
.app-mark span { margin-right: 8px; }
.counter-card {
  width: min(100%, 420px);
  padding: 36px;
  border: 1px solid #dce7f8;
  border-radius: 24px;
  background: white;
  box-shadow: 0 24px 70px #174b9418;
}
.eyebrow { color: #2865d7; font-size: 10px; font-weight: 800; letter-spacing: .16em; }
h1 { margin: 14px 0 8px; font-size: 32px; letter-spacing: -.04em; }
p, small { color: #64748b; line-height: 1.6; }
.counter-row { display: flex; align-items: center; justify-content: center; gap: 26px; margin: 28px 0 18px; }
.counter-row strong { min-width: 36px; text-align: center; font-size: 30px; }
.counter-button { width: 44px; height: 44px; border: 0; border-radius: 13px; color: white; background: #175bd5; font-size: 24px; cursor: pointer; }
.counter-button:hover { background: #0d47b5; }`,
  "package.json": `{
  "name": "kero-react-playground",
  "private": true,
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build"
  },
  "dependencies": {
    "react": "^19.0.0",
    "react-dom": "^19.0.0"
  },
  "devDependencies": {
    "typescript": "^5.0.0",
    "vite": "^6.0.0"
  }
}`,
  "tsconfig.json": `{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "jsx": "react-jsx",
    "strict": true,
    "noEmit": true
  },
  "include": ["src"]
}`,
};

const fileMeta: Record<FileName, { icon: typeof FileCode2; kind: string }> = {
  "App.tsx": { icon: FileCode2, kind: "TSX" },
  "styles.css": { icon: FileType2, kind: "CSS" },
  "package.json": { icon: FileJson, kind: "JSON" },
  "tsconfig.json": { icon: FileJson, kind: "JSON" },
};

const templates = [
  { name: "React + TypeScript", detail: "Componentes, tipos y estado", files: starterFiles },
  {
    name: "React + JSX",
    detail: "JavaScript moderno y componentes",
    files: {
      ...starterFiles,
      "App.tsx": `const { useState } = React;

function App() {
  const [active, setActive] = useState(false);
  return (
    <main className="app-shell">
      <section className="counter-card">
        <span className="eyebrow">REACT + JSX</span>
        <h1>Interfaz interactiva</h1>
        <p>Un componente React con estado.</p>
        <button className="counter-button" onClick={() => setActive(!active)}>
          {active ? "Activo" : "Activar"}
        </button>
      </section>
    </main>
  );
}`,
    } as ProjectFiles,
  },
];

function ReactSandbox() {
  const [files, setFiles] = useState<ProjectFiles>(starterFiles);
  const [activeFile, setActiveFile] = useState<FileName>("App.tsx");
  const [running, setRunning] = useState(false);
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [templateName, setTemplateName] = useState("React + TypeScript");
  const [runKey, setRunKey] = useState(0);

  const previewDocument = useMemo(() => {
    const component = files["App.tsx"];
    const styles = files["styles.css"];
    const safeStyles = styles.replace(/<\/style/gi, "<\\/style");
    const safeComponent = component
      .replace(/^\s*import\s+.*?;?\s*$/gm, "")
      .replace(/^\s*export\s+default\s+/gm, "")
      .replace(/^\s*export\s+/gm, "");
    return `<!doctype html>
<html lang="es"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body{margin:0;min-height:100%;} ${safeStyles}</style>
<script crossorigin src="https://unpkg.com/react@18/umd/react.development.js"><\\/script>
<script crossorigin src="https://unpkg.com/react-dom@18/umd/react-dom.development.js"><\\/script>
<script src="https://unpkg.com/@babel/standalone/babel.min.js"><\\/script>
</head><body><div id="root"></div>
<script type="text/babel" data-presets="typescript,react">
${safeComponent}
const RootComponent = typeof App !== "undefined" ? App : (() => <div style={{padding:24,fontFamily:"system-ui"}}>Define un componente llamado App para ver la vista previa.</div>);
ReactDOM.createRoot(document.getElementById("root")).render(<RootComponent />);
<\\/script></body></html>`;
  }, [files, runKey]);

  function updateFile(value: string) {
    setFiles((current) => ({ ...current, [activeFile]: value }));
  }

  function runProject() {
    setRunning(true);
    setRunKey((value) => value + 1);
  }

  function downloadHtml() {
    const blob = new Blob([previewDocument], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "mi-web-kero.html";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  function resetProject() {
    setFiles(starterFiles);
    setActiveFile("App.tsx");
    setRunning(false);
    setTemplateName("React + TypeScript");
  }

  function chooseTemplate(index: number) {
    const template = templates[index];
    if (!template) return;
    setFiles(template.files);
    setTemplateName(template.name);
    setActiveFile("App.tsx");
    setRunning(false);
  }

  const ActiveIcon = fileMeta[activeFile].icon;

  return (
    <main className="min-h-screen bg-[#f4f7fc] text-[#15233b]">
      <header className="sticky top-0 z-30 border-b border-[#dce5f2] bg-white/95 backdrop-blur">
        <div className="mx-auto flex min-h-[68px] max-w-[1600px] items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Button asChild variant="ghost" size="icon" className="text-[#52627a] hover:bg-[#edf3fc]">
              <Link to="/inicio" aria-label="Volver a Kero"><ArrowLeft className="h-5 w-5" /></Link>
            </Button>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#155bd5] text-white shadow-sm shadow-blue-200"><Blocks className="h-5 w-5" /></div>
            <div className="min-w-0">
              <p className="truncate font-bold tracking-tight">Kero Sandbox</p>
              <p className="text-xs text-[#718096]">Professional React Studio</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden items-center gap-1.5 rounded-full border border-[#d8e7dc] bg-[#f0faf3] px-3 py-1.5 text-xs font-medium text-[#287347] sm:inline-flex"><Check className="h-3.5 w-3.5" /> Entorno de prueba</span>
            <Button type="button" onClick={runProject} className="bg-[#155bd5] text-white hover:bg-[#104bb5]"><Play className="mr-2 h-4 w-4" /> Ejecutar</Button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1600px] px-3 py-5 sm:px-6 sm:py-7">
        <section className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[.18em] text-[#2162d0]"><Zap className="h-3.5 w-3.5" /> Laboratorio de desarrollo</p>
            <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">Crea y prueba aplicaciones React</h1>
            <p className="mt-1 max-w-2xl text-sm text-[#66758b]">Un espacio de experimentación con componentes, TypeScript, estilos y archivos de configuración. Tus proyectos de Kero no se modifican.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {templates.map((template, index) => (
              <Button key={template.name} type="button" size="sm" variant={templateName === template.name ? "default" : "outline"} onClick={() => chooseTemplate(index)} className={templateName === template.name ? "bg-[#155bd5] text-white" : "border-[#d6e1ef] bg-white text-[#42536c] hover:bg-[#edf3fc]"}>
                {template.name}
              </Button>
            ))}
          </div>
        </section>

        <div className="grid min-h-[690px] gap-4 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
          <section className="flex min-h-[620px] min-w-0 flex-col overflow-hidden rounded-2xl border border-[#dce5f2] bg-white shadow-[0_8px_32px_rgba(24,57,105,.06)]">
            <div className="flex items-center justify-between border-b border-[#e7edf5] px-4 py-3">
              <div className="flex items-center gap-2 text-sm font-semibold"><Folder className="h-4 w-4 text-[#2865d7]" /> proyecto-kero <ChevronRight className="h-3.5 w-3.5 text-[#9aa8ba]" /><span className="text-[#738198]">src</span></div>
              <span className="rounded-md bg-[#edf4ff] px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-[#1d5bc5]">React</span>
            </div>
            <div className="grid flex-1 grid-cols-[116px_minmax(0,1fr)] sm:grid-cols-[150px_minmax(0,1fr)]">
              <aside className="border-r border-[#e7edf5] bg-[#f8faff] p-2">
                <div className="flex items-center justify-between gap-1 px-2 py-2">
                  <p className="text-[10px] font-bold uppercase tracking-[.14em] text-[#8a98ac]">Archivos</p>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={downloadHtml}
                    disabled={!running}
                    title="Descargar tu web HTML"
                    aria-label="Descargar tu web HTML"
                    className="h-7 border-[#d8e0ea] bg-[#f1f3f5] px-2 text-[10px] text-[#64748b] hover:bg-[#e7ebef]"
                  >
                    <Download className="mr-1 h-3 w-3" /> Descargar
                  </Button>
                </div>
                {(Object.keys(files) as FileName[]).map((file) => {
                  const Icon = fileMeta[file].icon;
                  return <button key={file} type="button" onClick={() => setActiveFile(file)} className={`mb-1 flex w-full items-center gap-2 rounded-lg px-2 py-2.5 text-left text-xs transition ${activeFile === file ? "bg-[#e7f0ff] font-semibold text-[#155bd5]" : "text-[#53637a] hover:bg-[#edf3fa]"}`}><Icon className="h-4 w-4 shrink-0" /><span className="truncate">{file}</span></button>;
                })}
                <div className="mt-5 border-t border-[#e3eaf3] pt-3">
                  <p className="px-2 text-[10px] leading-relaxed text-[#8a98ac]">Stack del proyecto</p>
                  <p className="px-2 pt-2 text-[11px] font-medium text-[#52627a]">React 18</p>
                  <p className="px-2 pt-1 text-[11px] font-medium text-[#52627a]">TypeScript</p>
                  <p className="px-2 pt-1 text-[11px] font-medium text-[#52627a]">CSS</p>
                </div>
              </aside>
              <div className="flex min-w-0 flex-col">
                <div className="flex min-h-11 items-center justify-between border-b border-[#e7edf5] bg-white px-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#33445d]"><ActiveIcon className="h-4 w-4 text-[#2865d7]" />{activeFile}<span className="text-[10px] font-normal text-[#9aa8ba]">{fileMeta[activeFile].kind}</span></div>
                  <span className="text-[10px] text-[#9aa8ba]">Editando</span>
                </div>
                <textarea
                  aria-label={`Editor de ${activeFile}`}
                  value={files[activeFile]}
                  onChange={(event) => updateFile(event.target.value)}
                  spellCheck={false}
                  autoCapitalize="off"
                  autoCorrect="off"
                  className="min-h-[520px] w-full flex-1 resize-y bg-white p-4 font-mono text-[12px] leading-[1.8] text-[#1d3557] outline-none focus:bg-[#fcfdff] sm:p-5 sm:text-[13px]"
                />
                <div className="flex items-center justify-between border-t border-[#edf1f6] px-3 py-2 text-[10px] text-[#94a1b3]"><span>{fileMeta[activeFile].kind} · UTF-8</span><span>{files[activeFile].split("\n").length} líneas</span></div>
              </div>
            </div>
          </section>

          <section className="flex min-h-[620px] min-w-0 flex-col overflow-hidden rounded-2xl border border-[#dce5f2] bg-white shadow-[0_8px_32px_rgba(24,57,105,.06)]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e7edf5] px-4 py-3">
              <div className="flex items-center gap-2 text-sm font-semibold"><span className="h-2 w-2 rounded-full bg-[#2ab879]" /> Vista previa de la aplicación</div>
              <div className="flex items-center gap-1 rounded-lg border border-[#e2eaf4] bg-[#f7faff] p-1">
                <Button type="button" size="icon" variant={device === "desktop" ? "secondary" : "ghost"} onClick={() => setDevice("desktop")} aria-label="Vista escritorio" className="h-7 w-8"><Monitor className="h-4 w-4" /></Button>
                <Button type="button" size="icon" variant={device === "mobile" ? "secondary" : "ghost"} onClick={() => setDevice("mobile")} aria-label="Vista móvil" className="h-7 w-8"><Smartphone className="h-4 w-4" /></Button>
              </div>
            </div>
            <div className="flex flex-1 items-start justify-center overflow-auto bg-[#f3f6fb] p-3 sm:p-5">
              {running ? (
                <iframe key={runKey} title="Vista previa React" srcDoc={previewDocument} sandbox="allow-scripts" className={device === "mobile" ? "h-[620px] w-[375px] max-w-full shrink-0 rounded-[26px] border-[7px] border-[#d7e0ec] bg-white shadow-lg" : "h-[620px] w-full min-w-0 rounded-xl border border-[#d6e0eb] bg-white shadow-sm"} />
              ) : (
                <div className="flex min-h-[500px] w-full flex-col items-center justify-center text-center">
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#eaf2ff] text-[#155bd5]"><Play className="h-7 w-7" /></div>
                  <h2 className="mt-5 text-lg font-bold text-[#1d2e49]">Tu aplicación aparecerá aquí</h2>
                  <p className="mt-2 max-w-xs text-sm leading-relaxed text-[#75849a]">Edita App.tsx y pulsa Ejecutar para compilar el componente React en la vista previa.</p>
                  <Button type="button" onClick={runProject} className="mt-5 bg-[#155bd5] text-white hover:bg-[#104bb5]"><Play className="mr-2 h-4 w-4" /> Ejecutar proyecto</Button>
                </div>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e7edf5] px-4 py-3 text-[11px] text-[#7a899e]">
              <span className="flex items-center gap-1.5"><Terminal className="h-3.5 w-3.5" /> {running ? "Vista previa ejecutada" : "Esperando ejecución"}</span>
              <span>React · TSX · CSS</span>
            </div>
          </section>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#dce5f2] bg-white px-4 py-3">
          <p className="text-xs leading-relaxed text-[#718096]">El Sandbox es independiente: no guarda ni publica código y no toca tus proyectos reales.</p>
          <Button type="button" variant="outline" size="sm" onClick={resetProject} className="border-[#d6e1ef] text-[#53637a] hover:bg-[#f3f7fd]"><RefreshCw className="mr-2 h-3.5 w-3.5" /> Restablecer proyecto</Button>
        </div>
        <p className="mt-4 text-center text-[10px] text-[#9aa8ba]">El entorno de vista previa carga React y Babel desde un CDN público. No usa la API de Kero.</p>
      </div>
    </main>
  );
}
