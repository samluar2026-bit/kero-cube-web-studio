import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ArrowLeft, Code2, FlaskConical, MousePointer2, Play, RotateCcw, Smartphone, Monitor } from "lucide-react";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/sandbox")({
  head: () => ({
    meta: [
      { title: "Sandbox HTML — Kero" },
      { name: "description", content: "Prueba código HTML localmente en el Sandbox de Kero." },
    ],
  }),
  component: HtmlSandbox,
});

const starterCode = `<!doctype html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Mi primera web</title>
  <style>
    body {
      font-family: system-ui, sans-serif;
      background: #eef4ff;
      color: #172554;
      display: grid;
      min-height: 100vh;
      place-items: center;
      margin: 0;
    }
    .card {
      background: white;
      padding: 32px;
      border-radius: 20px;
      text-align: center;
      box-shadow: 0 12px 40px #1e3a8a22;
    }
    button {
      border: 0;
      border-radius: 10px;
      padding: 10px 16px;
      background: #2563eb;
      color: white;
      cursor: pointer;
    }
  </style>
</head>
<body>
  <main class="card">
    <h1>¡Hola jeje! 👋</h1>
    <p>Mi primera página funciona en Kero Sandbox.</p>
    <button onclick="document.querySelector('p').textContent = '¡El botón funciona!'">
      Pruébame
    </button>
  </main>
</body>
</html>`;

const examples = [
  {
    name: "Hola jeje",
    code: starterCode,
  },
  {
    name: "Tarjeta sencilla",
    code: `<!doctype html>
<html lang="es">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Tarjeta</title>
<style>
body{margin:0;min-height:100vh;display:grid;place-items:center;background:#101827;font-family:Arial,sans-serif;color:white}
article{max-width:320px;padding:28px;border:1px solid #334155;border-radius:20px;background:#1e293b}
span{color:#60a5fa;font-size:13px}h1{margin:12px 0}p{color:#cbd5e1;line-height:1.6}
</style></head>
<body><article><span>MI PRIMER PROYECTO</span><h1>Hola, mundo</h1><p>Esta tarjeta está hecha con HTML y CSS.</p></article></body></html>`,
  },
  {
    name: "Botón interactivo",
    code: `<!doctype html>
<html lang="es">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Botón</title>
<style>
body{font-family:system-ui;display:grid;place-items:center;min-height:100vh;margin:0;background:#f8fafc}
main{text-align:center;padding:30px}button{padding:14px 22px;border:0;border-radius:12px;background:#dc2626;color:white;font-weight:700;font-size:16px}
</style></head>
<body><main><h1>Prueba el botón</h1><p id="mensaje">Todavía no lo has pulsado.</p><button onclick="document.getElementById('mensaje').textContent='¡Funciona correctamente!'">Hacer clic</button></main></body></html>`,
  },
];

function HtmlSandbox() {
  const [code, setCode] = useState(starterCode);
  const [preview, setPreview] = useState("");
  const [pointerMode, setPointerMode] = useState(false);
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [hasRun, setHasRun] = useState(false);

  const previewDocument = useMemo(() => {
    if (!preview) return "";
    if (!pointerMode) return preview;
    const pointerStyle = "<style>*{cursor:crosshair!important}a,button,input,select,textarea,[role=button]{cursor:pointer!important}</style>";
    return preview.replace(/<head([^>]*)>/i, (match) => match + pointerStyle);
  }, [preview, pointerMode]);

  function startPreview() {
    setPreview(code);
    setHasRun(true);
  }

  function resetCode() {
    setCode(starterCode);
    setPreview("");
    setHasRun(false);
  }

  return (
    <main className="min-h-screen bg-[#080f1d] text-slate-100">
      <header className="border-b border-white/10 bg-[#0b1424]">
        <div className="mx-auto flex min-h-16 max-w-[1500px] items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Button asChild variant="ghost" size="icon" className="shrink-0 text-slate-300 hover:bg-white/10 hover:text-white">
              <Link to="/inicio" aria-label="Volver al inicio"><ArrowLeft className="h-5 w-5" /></Link>
            </Button>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-blue-400/20 bg-blue-500/10 text-blue-300">
              <FlaskConical className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate font-semibold tracking-tight">Kero Sandbox</p>
              <p className="text-xs text-slate-400">Laboratorio local de HTML</p>
            </div>
          </div>
          <span className="hidden rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-1 text-xs text-emerald-300 sm:inline-flex">● Entorno aislado</span>
        </div>
      </header>

      <div className="mx-auto max-w-[1500px] px-4 py-6 sm:px-6">
        <section className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-blue-300">Aplicaciones de prueba</p>
            <h1 className="mt-2 text-2xl font-bold sm:text-3xl">Pruebas de HTML</h1>
            <p className="mt-1 text-sm text-slate-400">Escribe tu código, ejecútalo y comprueba el resultado sin modificar tus proyectos.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {examples.map((example) => (
              <Button key={example.name} type="button" variant="outline" size="sm" onClick={() => { setCode(example.code); setPreview(""); setHasRun(false); }} className="border-white/15 bg-white/5 text-slate-200 hover:bg-white/10 hover:text-white">
                {example.name}
              </Button>
            ))}
          </div>
        </section>

        <div className="grid min-h-[680px] gap-4 xl:grid-cols-2">
          <section className="flex min-h-[520px] min-w-0 flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#101b2d] shadow-2xl shadow-black/20">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
              <div className="flex items-center gap-2"><Code2 className="h-4 w-4 text-blue-300" /><span className="text-sm font-semibold">Editor · index.html</span></div>
              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" size="sm" variant="ghost" onClick={resetCode} className="text-slate-400 hover:bg-white/10 hover:text-white"><RotateCcw className="mr-1.5 h-4 w-4" />Restablecer</Button>
                <Button type="button" size="sm" onClick={startPreview} className="bg-blue-600 text-white hover:bg-blue-500"><Play className="mr-1.5 h-4 w-4" />Iniciar web</Button>
              </div>
            </div>
            <div className="flex flex-1 flex-col p-3">
              <label htmlFor="kero-html-code" className="mb-2 text-xs text-slate-400">Código HTML, CSS y JavaScript</label>
              <textarea
                id="kero-html-code"
                value={code}
                onChange={(event) => setCode(event.target.value)}
                spellCheck={false}
                autoCapitalize="off"
                autoCorrect="off"
                className="min-h-[450px] w-full flex-1 resize-y rounded-xl border border-white/10 bg-[#070d17] p-4 font-mono text-[12px] leading-6 text-[#c7dcff] outline-none transition focus:border-blue-400/60 focus:ring-2 focus:ring-blue-400/10 sm:text-[13px]"
                aria-label="Editor de código HTML"
              />
              <p className="mt-2 text-xs text-slate-500">El código se ejecuta únicamente en el marco de vista previa de esta pantalla.</p>
            </div>
          </section>

          <section className="flex min-h-[520px] min-w-0 flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#101b2d] shadow-2xl shadow-black/20">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
              <div className="flex items-center gap-2"><span className="flex h-2 w-2 rounded-full bg-emerald-400" /><span className="text-sm font-semibold">Vista previa</span></div>
              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" size="sm" variant={pointerMode ? "default" : "outline"} onClick={() => setPointerMode((value) => !value)} className={pointerMode ? "bg-red-600 text-white hover:bg-red-500" : "border-red-500/50 bg-red-500/10 text-red-300 hover:bg-red-500/20 hover:text-red-200"}>
                  <MousePointer2 className="mr-1.5 h-4 w-4" />{pointerMode ? "Puntero activo" : "Modo puntero"}
                </Button>
                <div className="flex rounded-lg border border-white/10 bg-black/20 p-1">
                  <Button type="button" size="icon" variant={device === "desktop" ? "secondary" : "ghost"} onClick={() => setDevice("desktop")} aria-label="Vista de escritorio" className="h-7 w-8"><Monitor className="h-4 w-4" /></Button>
                  <Button type="button" size="icon" variant={device === "mobile" ? "secondary" : "ghost"} onClick={() => setDevice("mobile")} aria-label="Vista móvil" className="h-7 w-8"><Smartphone className="h-4 w-4" /></Button>
                </div>
              </div>
            </div>
            <div className="flex min-h-[450px] flex-1 items-start justify-center overflow-auto bg-[radial-gradient(#64748b33_1px,transparent_1px)] [background-size:18px_18px] p-3 sm:p-5">
              {hasRun ? (
                <iframe
                  title="Vista previa de HTML"
                  srcDoc={previewDocument}
                  sandbox="allow-scripts allow-forms allow-modals"
                  className={device === "mobile" ? "h-[620px] w-[375px] max-w-full shrink-0 rounded-[28px] border-[7px] border-[#263449] bg-white shadow-xl" : "h-[620px] w-full min-w-0 rounded-xl border border-slate-300 bg-white shadow-xl"}
                />
              ) : (
                <div className="flex min-h-[420px] w-full flex-col items-center justify-center text-center">
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-blue-300/20 bg-blue-400/10 text-blue-300"><Play className="h-7 w-7" /></div>
                  <h2 className="mt-5 text-lg font-semibold">Tu web aparecerá aquí</h2>
                  <p className="mt-2 max-w-xs text-sm leading-relaxed text-slate-400">Escribe o pega HTML en el editor y pulsa «Iniciar web».</p>
                </div>
              )}
            </div>
            <div className="flex items-center justify-between border-t border-white/10 px-4 py-2.5 text-xs text-slate-500">
              <span>{hasRun ? "Vista previa actualizada al iniciar" : "Esperando código"}</span>
              <span>HTML · CSS · JS</span>
            </div>
          </section>
        </div>
        <p className="mt-5 text-center text-xs text-slate-500">Sandbox independiente · No guarda ni publica tus pruebas · No modifica los proyectos de Kero</p>
      </div>
    </main>
  );
}
