import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowRight,
  BarChart3,
  Bot,
  Check,
  Layers,
  ShoppingBag,
  Users,
  Workflow,
  X,
  Bug,
  Upload,
  ShieldCheck,
  FileSearch,
  LoaderCircle,
  Copy,
  FlaskConical,
  BrainCircuit,
  Send,
  ExternalLink,
  RotateCcw,
} from "lucide-react";

import { KeroLogo } from "@/components/KeroLogo";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { MessageResponse } from "@/components/ai-elements/message";
import { keroAgentReply } from "@/lib/kero.functions";
import { AGE_STORAGE_KEY } from "@/lib/age-gate";
import { acknowledgeBlackFridayBonus, claimBlackFridayBonus } from "@/lib/kero-credits";

export const Route = createFileRoute("/inicio")({
  head: () => ({
    meta: [
      { title: "Kero — Desarrollo de webs complejas y honestas" },
      {
        name: "description",
        content:
          "Plataformas, paneles, tiendas e integraciones a medida. Kero construye webs complejas con plazos realistas y sin trucos.",
      },
      { property: "og:title", content: "Kero — Desarrollo de webs complejas y honestas" },
      {
        property: "og:description",
        content: "Plataformas y aplicaciones web a medida, construidas con honestidad.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
});

const builds = [
  { icon: Users, title: "Plataformas con cuentas", text: "Registro, perfiles, permisos por rol y áreas privadas para cada usuario." },
  { icon: BarChart3, title: "Paneles y datos", text: "Tableros que muestran lo importante, con datos reales y actualizados." },
  { icon: ShoppingBag, title: "Tiendas y pagos", text: "Catálogos, carritos, suscripciones y cobros seguros." },
  { icon: Workflow, title: "Integraciones", text: "Conectamos tu web con las herramientas que ya usas y automatizamos tareas." },
  { icon: Layers, title: "Herramientas internas", text: "Sistemas a medida para tu equipo: inventarios, reservas, gestión." },
  { icon: Bot, title: "Funciones con IA", text: "Asistentes, resúmenes y búsquedas inteligentes, solo donde aportan valor." },
];

const promises = [
  { title: "Decimos “no” cuando algo no conviene", text: "Si una función no te va a ayudar, te lo diremos antes de construirla." },
  { title: "Plazos realistas, no optimistas", text: "Preferimos prometer menos y cumplir, que al revés." },
  { title: "Sin patrones oscuros", text: "Nada de trucos para retener usuarios, casillas premarcadas ni bajas imposibles." },
  { title: "Tu código y tus datos son tuyos", text: "Todo lo que construimos para ti te pertenece desde el primer día." },
  { title: "Lenguaje claro", text: "Explicamos cada decisión sin jerga técnica innecesaria." },
];

const steps = [
  { n: "01", title: "Escuchar", text: "Entendemos el problema real antes de hablar de soluciones." },
  { n: "02", title: "Plan por escrito", text: "Qué se hará, qué no, y en qué orden. Sin letra pequeña." },
  { n: "03", title: "Construir por partes", text: "Ves avances funcionando desde las primeras semanas." },
  { n: "04", title: "Entregar y acompañar", text: "Lanzamos contigo y seguimos ahí cuando surgen dudas." },
];

const wontDo = [
  "Inventar reseñas, cifras o clientes",
  "Prometer el primer puesto en Google",
  "Esconder costes o funciones detrás de letra pequeña",
  "Recoger datos que no necesitas",
];


type AgentTurn = {
  role: "user" | "kero";
  text: string;
  sources?: { title: string; uri: string; domain: string }[];
};

function AgentBrain({ active = false, small = false }: { active?: boolean; small?: boolean }) {
  return (
    <span className={"agent-brain " + (active ? "agent-brain-active " : "") + (small ? "agent-brain-small" : "")} aria-hidden="true">
      <BrainCircuit className="agent-brain-base" />
      <svg viewBox="0 0 32 32" className="agent-brain-neurons">
        <path d="M7 16 C11 8 18 8 25 15 M9 23 C14 18 19 18 24 23" />
        <circle className="agent-neuron-dot agent-neuron-dot-one" cx="8" cy="16" r="1.35" />
        <circle className="agent-neuron-dot agent-neuron-dot-two" cx="16" cy="11" r="1.25" />
        <circle className="agent-neuron-dot agent-neuron-dot-three" cx="24" cy="16" r="1.35" />
      </svg>
    </span>
  );
}

function Home() {
  const navigate = useNavigate();
  const agentReplyFn = useServerFn(keroAgentReply);
  const [status, setStatus] = useState<string | null>(null);
  const [agentOpen, setAgentOpen] = useState(false);
  const [agentPrompt, setAgentPrompt] = useState("");
  const [agentBusy, setAgentBusy] = useState(false);
  const [agentError, setAgentError] = useState<string | null>(null);
  const [agentTurns, setAgentTurns] = useState<AgentTurn[]>([]);
  const [showBlackFriday, setShowBlackFriday] = useState(false);
  const [showApkChecker, setShowApkChecker] = useState(false);
  const [apkBusy, setApkBusy] = useState(false);
  const [apkReport, setApkReport] = useState<{ name: string; size: number; hash: string; zipValid: boolean } | null>(null);
  const [apkError, setApkError] = useState<string | null>(null);

  useEffect(() => {
    const stored = sessionStorage.getItem(AGE_STORAGE_KEY);
    if (stored !== "junior" && stored !== "adult") {
      navigate({ to: "/", replace: true });
      return;
    }
    setStatus(stored);
    setShowBlackFriday(claimBlackFridayBonus());
  }, [navigate]);

  async function analyzeApk(file?: File) {
    if (!file) return;
    setApkError(null);
    setApkReport(null);
    if (!file.name.toLowerCase().endsWith(".apk")) {
      setApkError("Selecciona un archivo con extensión .apk.");
      return;
    }
    if (file.size > 200 * 1024 * 1024) {
      setApkError("El archivo supera el límite de 200 MB.");
      return;
    }
    setApkBusy(true);
    try {
      const bytes = await file.arrayBuffer();
      const view = new DataView(bytes);
      const zipValid = bytes.byteLength >= 4 && view.getUint8(0) === 0x50 && view.getUint8(1) === 0x4b;
      const digest = await crypto.subtle.digest("SHA-256", bytes);
      const hash = Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
      setApkReport({ name: file.name, size: file.size, hash, zipValid });
    } catch (error) {
      console.error("APK hash analysis failed", error);
      setApkError("No se pudo leer o calcular el hash de este archivo en el navegador.");
    } finally {
      setApkBusy(false);
    }
  }

  function changeAge() {
    sessionStorage.removeItem(AGE_STORAGE_KEY);
    navigate({ to: "/" });
  }

  async function sendAgentMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const prompt = agentPrompt.trim();
    if (!prompt || agentBusy) return;

    const previousTurns = agentTurns.slice(-20);
    setAgentTurns((current) => [...current, { role: "user", text: prompt }]);
    setAgentPrompt("");
    setAgentError(null);
    setAgentBusy(true);

    try {
      const result = await agentReplyFn({
        data: {
          prompt,
          history: previousTurns.map((turn) => ({ role: turn.role, text: turn.text })),
          ageGroup: status === "adult" ? "adult" : "junior",
        },
      });
      if (!result.ok) {
        setAgentError(result.error);
        setAgentPrompt(prompt);
        return;
      }
      setAgentTurns((current) => [
        ...current,
        {
          role: "kero",
          text: result.value.answer,
          sources: result.value.sources,
        },
      ]);
    } catch (error) {
      console.error("Kero intelligent agent request failed", error);
      setAgentError("No se pudo completar la consulta. Comprueba la conexión e inténtalo de nuevo.");
      setAgentPrompt(prompt);
    } finally {
      setAgentBusy(false);
    }
  }

  if (showBlackFriday) {
    return (
      <main className="fixed inset-0 z-[100] flex min-h-screen flex-col items-center justify-center bg-black px-6 text-center text-white">
        <KeroLogo eager className="h-32 w-32 [filter:brightness(0)]" />
        <p className="mt-3 text-3xl font-bold tracking-tight text-white">Kero</p>
        <h1 className="mt-10 max-w-md text-2xl font-bold leading-tight sm:text-3xl">¡Kero también se une al Black Friday!</h1>
        <p className="mt-4 max-w-sm text-base leading-relaxed text-white/80">Te hemos regalado <strong className="text-white">90 créditos</strong> para que sigas creando webs.</p>
        <Button type="button" onClick={() => { acknowledgeBlackFridayBonus(); setShowBlackFriday(false); }} className="mt-9 min-w-36 bg-green-500 px-8 text-base font-bold text-black hover:bg-green-400">OK</Button>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b bg-background/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <div className="flex items-center gap-3">
            <Button type="button" size="icon" aria-label="Abrir APK Hash Checker" title="APK Hash Checker" onClick={() => { setShowApkChecker(true); setApkReport(null); setApkError(null); }} className="h-10 w-10 bg-primary text-primary-foreground shadow-sm hover:bg-primary/90">
              <Bug className="h-5 w-5" />
            </Button>
            <KeroLogo eager className="h-9 w-9" />
            <span className="font-display text-xl font-bold tracking-tight">Kero</span>
          </div>
          <nav className="hidden items-center gap-7 text-sm text-muted-foreground md:flex">
            <a href="#construimos" className="transition-colors hover:text-foreground">Qué construimos</a>
            <a href="#compromisos" className="transition-colors hover:text-foreground">Compromisos</a>
            <a href="#proceso" className="transition-colors hover:text-foreground">Cómo trabajamos</a>
          </nav>
          <div className="flex shrink-0 items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setAgentOpen(true)} className="h-9 gap-1.5 border-[#B8D0F5] bg-white px-2 text-xs text-[#1256D8] shadow-sm hover:bg-[#EAF2FF] hover:text-[#0B47B5] sm:px-3 sm:text-sm">
              <BrainCircuit className="h-4 w-4 shrink-0" />
              <span>Agente inteligente</span>
            </Button>
            <Button variant="outline" size="sm" onClick={changeAge} className="h-9 px-2 text-xs sm:px-3 sm:text-sm">
              Cambiar edad
            </Button>
          </div>
        </div>
        {status === "junior" && (
          <div className="border-t bg-accent px-5 py-2 text-center text-xs text-accent-foreground">
            Estás navegando como usuario de +10. Si quieres empezar un proyecto, hazlo junto a un adulto.
          </div>
        )}
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-grid opacity-50 [mask-image:linear-gradient(to_bottom,black,transparent)]" />
        <div className="pointer-events-none absolute inset-0 bg-hero" />
        <div className="relative mx-auto grid max-w-6xl gap-14 px-5 pb-24 pt-20 md:grid-cols-[1.15fr_1fr] md:items-center md:pt-28">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.25em] text-primary">
              Desarrollo web a medida
            </p>
            <h1 className="mt-5 text-5xl font-extrabold leading-[1.02] md:text-7xl">
              Webs complejas.
              <br />
              <span className="text-primary">Hechas con honestidad.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground">
              En Kero diseñamos y desarrollamos plataformas, aplicaciones web y sistemas a medida.
              Te decimos qué se puede hacer, cuánto esfuerzo lleva y qué no vamos a hacer.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Button asChild size="lg" className="h-12 px-6 text-base">
                <Link to="/kero">
                  Crear mi web con Kero IA <ArrowRight className="ml-1 h-4 w-4" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="h-12 px-6 text-base">
                <Link to="/sandbox">
                  <FlaskConical className="mr-2 h-4 w-4" /> Abrir Sandbox
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="h-12 px-6 text-base">
                <a href="#construimos">Ver qué construimos</a>
              </Button>
              <Button asChild size="lg" variant="outline" className="h-12 px-6 text-base">
                <a href="#compromisos">Nuestros compromisos</a>
              </Button>
            </div>
          </div>

          {/* Honest spec sheet */}
          <div className="rounded-xl border bg-card p-6 font-mono text-sm shadow-card">
            <div className="flex items-center justify-between border-b pb-4">
              <span className="text-xs uppercase tracking-widest text-muted-foreground">
                Ficha de proyecto
              </span>
              <span className="rounded bg-accent px-2 py-0.5 text-xs text-accent-foreground">
                ejemplo
              </span>
            </div>
            <dl className="mt-4 space-y-3">
              {[
                ["Proyecto", "Plataforma de reservas"],
                ["Usuarios", "Clientes + equipo interno"],
                ["Incluye", "Cuentas, pagos, panel"],
                ["No incluye", "App nativa (por ahora)"],
                ["Riesgo conocido", "Integración con proveedor"],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">{k}</dt>
                  <dd className="text-right text-foreground">{v}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-5 border-t pt-4">
              <p className="text-xs text-muted-foreground">Fases</p>
              <div className="mt-3 space-y-2">
                {[
                  ["Base y cuentas", "w-full"],
                  ["Reservas y pagos", "w-3/4"],
                  ["Panel interno", "w-1/2"],
                ].map(([label, width]) => (
                  <div key={label}>
                    <div className="flex justify-between text-xs">
                      <span>{label}</span>
                    </div>
                    <div className="mt-1 h-1.5 rounded-full bg-muted">
                      <div className={`h-1.5 rounded-full bg-primary ${width}`} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <p className="mt-5 text-xs leading-relaxed text-muted-foreground">
              Así de claro es cada plan que te entregamos: lo que entra, lo que no y los riesgos.
            </p>
          </div>
        </div>
      </section>

      {/* What we build */}
      <section id="construimos" className="scroll-mt-20 border-t">
        <div className="mx-auto max-w-6xl px-5 py-24">
          <div className="max-w-2xl">
            <p className="font-mono text-xs uppercase tracking-[0.25em] text-primary">Qué construimos</p>
            <h2 className="mt-4 text-4xl font-bold md:text-5xl">
              Lo complejo, explicado y bien hecho.
            </h2>
            <p className="mt-4 text-muted-foreground">
              No hacemos plantillas. Construimos webs con lógica real: usuarios, datos, pagos y
              procesos que tienen que funcionar todos los días.
            </p>
          </div>
          <div className="mt-14 grid gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-2 lg:grid-cols-3">
            {builds.map(({ icon: Icon, title, text }) => (
              <div key={title} className="bg-card p-7 transition-colors hover:bg-secondary">
                <Icon className="h-6 w-6 text-primary" strokeWidth={1.75} />
                <h3 className="mt-5 text-lg font-bold">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Promises */}
      <section id="compromisos" className="scroll-mt-20 bg-ink text-ink-foreground">
        <div className="mx-auto grid max-w-6xl gap-14 px-5 py-24 md:grid-cols-[1fr_1.4fr]">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.25em] text-primary-glow">
              Compromisos
            </p>
            <h2 className="mt-4 text-4xl font-bold md:text-5xl">La honestidad no es un eslogan.</h2>
            <p className="mt-4 text-ink-muted">
              Son reglas que seguimos en cada proyecto, aunque a veces nos cuesten un cliente.
            </p>
          </div>
          <ol className="divide-y divide-ink-border border-y border-ink-border">
            {promises.map((p, i) => (
              <li key={p.title} className="flex gap-6 py-6">
                <span className="font-mono text-sm text-primary-glow">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <div>
                  <h3 className="text-lg font-bold">{p.title}</h3>
                  <p className="mt-1 text-sm text-ink-muted">{p.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Process */}
      <section id="proceso" className="scroll-mt-20">
        <div className="mx-auto max-w-6xl px-5 py-24">
          <p className="font-mono text-xs uppercase tracking-[0.25em] text-primary">Cómo trabajamos</p>
          <h2 className="mt-4 max-w-2xl text-4xl font-bold md:text-5xl">
            Cuatro pasos, sin sorpresas.
          </h2>
          <div className="mt-14 grid gap-6 md:grid-cols-4">
            {steps.map((s) => (
              <div key={s.n} className="relative border-t-2 border-primary pt-6">
                <span className="font-mono text-sm text-muted-foreground">{s.n}</span>
                <h3 className="mt-2 text-xl font-bold">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Will / won't */}
      <section className="border-t bg-secondary/50">
        <div className="mx-auto grid max-w-6xl gap-6 px-5 py-24 md:grid-cols-2">
          <div className="rounded-xl border bg-card p-8 shadow-card">
            <h3 className="text-2xl font-bold">Lo que sí hacemos</h3>
            <ul className="mt-6 space-y-3 text-sm">
              {[
                "Planes por escrito antes de empezar",
                "Avances visibles y funcionando",
                "Avisar pronto cuando algo se complica",
                "Dejarte todo documentado y en tus manos",
              ].map((t) => (
                <li key={t} className="flex gap-3">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  {t}
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-xl border bg-card p-8 shadow-card">
            <h3 className="text-2xl font-bold">Lo que no hacemos</h3>
            <ul className="mt-6 space-y-3 text-sm">
              {wontDo.map((t) => (
                <li key={t} className="flex gap-3">
                  <X className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
                  {t}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Closing */}
      <section className="border-t">
        <div className="mx-auto flex max-w-4xl flex-col items-center px-5 py-24 text-center">
          <KeroLogo className="h-20 w-20" />
          <h2 className="mt-6 text-4xl font-bold md:text-5xl">
            Cuéntanos el problema, no la solución.
          </h2>
          <p className="mt-4 max-w-xl text-muted-foreground">
            Las mejores webs empiezan por entender bien qué hay que resolver. Nosotros nos
            encargamos de la complejidad, y te la explicamos con claridad.
          </p>
        </div>
      </section>

      {showApkChecker && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center overflow-y-auto bg-[#0B152C]/75 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="apk-checker-title">
          <section className="relative my-auto w-full max-w-2xl rounded-2xl border border-[#DCE5F2] bg-[#F4F7FB] p-5 text-[#0B152C] shadow-2xl sm:p-8">
            <Button type="button" variant="ghost" size="icon" aria-label="Cerrar analizador" onClick={() => { if (!apkBusy) setShowApkChecker(false); }} className="absolute right-3 top-3 text-[#4E5969] hover:bg-[#E7EEF8]"><X className="h-5 w-5" /></Button>
            <div className="flex items-center gap-3"><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#1256D8] text-white"><Bug className="h-6 w-6" /></div><div><p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#1256D8]">Kero Security</p><h2 id="apk-checker-title" className="text-2xl font-bold">APK Hash Checker</h2></div></div>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#4E5969]">Calcula la huella SHA-256 del APK y revisa su cabecera ZIP. El archivo se procesa localmente en este navegador.</p>
            <label htmlFor="kero-apk-file" className="mt-6 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#9DB9E8] bg-white px-5 py-8 text-center hover:border-[#1256D8] hover:bg-[#F8FAFF]"><Upload className="h-8 w-8 text-[#1256D8]" /><span className="mt-3 font-semibold">Subir archivo APK</span><span className="mt-1 text-xs text-[#4E5969]">Selecciona un archivo .apk · Máximo 200 MB</span><input id="kero-apk-file" type="file" accept=".apk,application/vnd.android.package-archive" className="sr-only" disabled={apkBusy} onChange={(event) => { void analyzeApk(event.target.files?.[0]); event.currentTarget.value = ""; }} /></label>
            {apkBusy && <div className="my-7 flex flex-col items-center rounded-xl border border-[#DCE5F2] bg-white px-4 py-8 text-center"><div className="relative flex h-20 w-20 items-center justify-center"><span className="absolute inset-0 animate-ping rounded-full bg-[#1256D8]/15" /><div className="relative flex h-16 w-16 animate-spin items-center justify-center rounded-full border-4 border-[#DCE5F2] border-t-[#1256D8]"><FileSearch className="h-7 w-7 text-[#1256D8]" /></div></div><p className="mt-4 font-semibold">Analizando APK…</p><p className="mt-1 text-xs text-[#4E5969]">Calculando SHA-256 y revisando la cabecera</p></div>}
            {apkError && <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{apkError}</p>}
            {apkReport && <div className="mt-6 space-y-3"><div className="flex items-center gap-2 rounded-lg border border-[#B8D3C4] bg-[#EFF8F2] p-3 text-sm text-[#205A39]"><ShieldCheck className="h-5 w-5" /><span className="font-semibold">Análisis del archivo completado</span></div><div className="rounded-xl border border-[#DCE5F2] bg-white p-4"><p className="text-xs text-[#4E5969]">Archivo analizado</p><p className="mt-1 break-all font-semibold">{apkReport.name}</p><div className="mt-3 grid grid-cols-2 gap-3 text-sm"><div><p className="text-xs text-[#4E5969]">Tamaño</p><p className="font-semibold">{(apkReport.size / 1024 / 1024).toFixed(2)} MB</p></div><div><p className="text-xs text-[#4E5969]">Cabecera ZIP</p><p className="font-semibold">{apkReport.zipValid ? "Reconocida" : "No reconocida"}</p></div></div><div className="mt-4 border-t border-[#E7EDF5] pt-3"><p className="text-xs text-[#4E5969]">Hash SHA-256</p><p className="mt-1 break-all font-mono text-xs leading-relaxed">{apkReport.hash}</p><Button type="button" variant="outline" size="sm" className="mt-3 border-[#C9D8EE] text-[#1256D8]" onClick={() => void navigator.clipboard.writeText(apkReport.hash)}><Copy className="mr-2 h-3.5 w-3.5" />Copiar hash</Button></div></div><div className="rounded-xl border border-[#DCE5F2] bg-white p-4"><h3 className="font-semibold">Permisos y contenido interno</h3><p className="mt-1 text-sm leading-relaxed text-[#4E5969]">Todavía no se extraen. La lectura de permisos requiere decodificar el AndroidManifest.xml binario del APK; esta versión no afirma haberlo analizado.</p></div><p className="text-xs leading-relaxed text-[#4E5969]">Importante: el hash identifica el archivo, pero no indica si es seguro. Una cabecera ZIP válida tampoco demuestra que esté libre de malware.</p></div>}
            {!apkReport && !apkBusy && <p className="mt-5 text-center text-xs text-[#4E5969]">El APK no se ejecuta ni instala. Este comprobador calcula su hash y revisa la cabecera del archivo.</p>}
          </section>
        </div>
      )}
      <Dialog open={agentOpen} onOpenChange={setAgentOpen}>
        <DialogContent className="agent-chat flex h-[95dvh] max-h-[960px] w-[calc(100vw-0.5rem)] max-w-5xl flex-col gap-0 overflow-hidden rounded-2xl border border-[#B8D0F5] bg-[#F5F9FF] p-0 shadow-2xl sm:h-[90vh]">
          <DialogHeader className="agent-chat-header border-b px-4 py-4 pr-12 text-left sm:px-6">
            <div className="flex items-center gap-3">
              <AgentBrain active={agentBusy} />
              <div className="min-w-0">
                <DialogTitle className="text-lg">Agente inteligente</DialogTitle>
                <DialogDescription className="mt-1">
                  Conversación natural con Gemini y búsqueda web verificada cuando hace falta.
                </DialogDescription>
              </div>
              <span className="ml-auto hidden rounded-full border px-2.5 py-1 font-mono text-[10px] text-muted-foreground sm:inline-flex">
                GEMINI · WEB
              </span>
            </div>
          </DialogHeader>

          <div className="agent-chat-messages min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-5 sm:px-6" aria-live="polite">
            {agentTurns.length === 0 && (
              <div className="flex min-h-[250px] flex-col items-center justify-center px-4 text-center">
                <AgentBrain />
                <h3 className="mt-4 text-lg font-semibold">¿Qué quieres consultar?</h3>
                <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
                  Puedes preguntar, pedir explicaciones o solicitar que investigue información actual. Kero indicará cuándo algo no se puede verificar.
                </p>
                <p className="mt-4 text-xs text-muted-foreground">
                  No garantiza resultados ni inventa fuentes cuando faltan datos.
                </p>
              </div>
            )}

            {agentTurns.map((turn, index) => (
              <div key={index} className={turn.role === "user" ? "flex justify-end" : "flex items-start gap-3"}>
                {turn.role === "kero" && <AgentBrain small />}
                <div className={turn.role === "user"
                  ? "max-w-[88%] rounded-2xl rounded-br-sm bg-primary px-4 py-3 text-sm text-primary-foreground"
                  : "min-w-0 max-w-[92%] flex-1 pt-1 text-sm leading-relaxed"}>
                  {turn.role === "user" ? (
                    <p className="whitespace-pre-wrap">{turn.text}</p>
                  ) : (
                    <>
                      <MessageResponse className="kero-markdown-response">{turn.text}</MessageResponse>
                      {turn.sources && turn.sources.length > 0 && (
                        <div className="mt-3 space-y-2 rounded-xl border bg-card p-3">
                          <p className="text-xs font-semibold text-muted-foreground">Fuentes devueltas por la búsqueda</p>
                          {turn.sources.map((source) => (
                            <a key={source.uri} href={source.uri} target="_blank" rel="noreferrer" className="flex min-w-0 items-center gap-2 text-xs text-primary underline-offset-4 hover:underline">
                              <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                              <span className="min-w-0 flex-1 truncate">{source.title}</span>
                              <span className="shrink-0 text-muted-foreground">{source.domain}</span>
                            </a>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            ))}

            {agentBusy && (
              <div className="flex items-center gap-3 py-2" role="status">
                <AgentBrain active small />
                <span className="text-sm text-muted-foreground">Preparando la mejor respuesta...</span>
              </div>
            )}
            {agentError && (
              <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
                {agentError}
              </div>
            )}
          </div>

          <form onSubmit={sendAgentMessage} className="agent-chat-composer border-t bg-background p-3 sm:p-4">
            <div className="agent-chat-input flex items-end gap-2 rounded-2xl border bg-card p-2 shadow-sm focus-within:ring-2 focus-within:ring-ring">
              <textarea
                value={agentPrompt}
                onChange={(event) => setAgentPrompt(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    event.currentTarget.form?.requestSubmit();
                  }
                }}
                placeholder="Escribe tu pregunta..."
                aria-label="Pregunta para el Agente inteligente"
                maxLength={6000}
                rows={2}
                disabled={agentBusy}
                className="max-h-36 min-h-[48px] flex-1 resize-y bg-transparent px-2 py-2 text-sm outline-none placeholder:text-muted-foreground disabled:opacity-60"
              />
              <Button type="submit" size="icon" aria-label="Enviar pregunta" disabled={!agentPrompt.trim() || agentBusy} className="mb-0.5 h-10 w-10 shrink-0 rounded-xl">
                <Send className="h-4 w-4" />
              </Button>
            </div>
            <div className="mt-2 flex items-center justify-between gap-2">
              <p className="text-[11px] text-muted-foreground">La búsqueda web se activa cuando la consulta requiere información actual o la solicitas.</p>
              <Button type="button" variant="ghost" size="sm" disabled={agentBusy || agentTurns.length === 0} onClick={() => { setAgentTurns([]); setAgentError(null); setAgentPrompt(""); }} className="h-7 shrink-0 px-2 text-xs text-muted-foreground">
                <RotateCcw className="mr-1 h-3 w-3" /> Nueva
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-5 py-8 text-sm text-muted-foreground sm:flex-row">
          <div className="flex items-center gap-2">
            <KeroLogo className="h-6 w-6" />
            <span className="font-display font-bold text-foreground">Kero</span>
          </div>
          <p>Webs complejas, hechas con honestidad. © {new Date().getFullYear()} Kero</p>
        </div>
      </footer>
    </div>
  );
}
