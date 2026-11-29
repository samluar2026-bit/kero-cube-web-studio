import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowLeft, BookOpen, ChefHat, Clock3, CookingPot, Heart, Image as ImageIcon,
  Leaf, ListChecks, LoaderCircle, Plus, Search, Sparkles, Timer, Utensils, WandSparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { keroChefRecipe, type KeroChefRecipeResult } from "@/lib/kero.functions";
import { cn } from "@/lib/utils";

type ChefTab = "recipe" | "ingredients" | "timer" | "favorites";
type FoodImage = { url: string; page: string; title: string; credit: string; license: string };

const FAVORITES_KEY = "kero-chef-favorites-v1";

async function findFoodImages(queries: string[]): Promise<FoodImage[]> {
  const collected: FoodImage[] = [];
  for (const query of queries.slice(0, 2)) {
    try {
      const params = new URLSearchParams({
        action: "query",
        generator: "search",
        gsrsearch: `filetype:bitmap ${query}`,
        gsrnamespace: "6",
        gsrlimit: "4",
        prop: "imageinfo",
        iiprop: "url|extmetadata",
        iiurlwidth: "1000",
        format: "json",
        origin: "*",
      });
      const response = await fetch(`https://commons.wikimedia.org/w/api.php?${params.toString()}`);
      if (!response.ok) continue;
      const data = await response.json();
      const pages = Object.values(data?.query?.pages ?? {}) as Array<any>;
      for (const page of pages) {
        const info = page.imageinfo?.[0];
        if (!info?.thumburl && !info?.url) continue;
        const meta = info.extmetadata ?? {};
        const clean = (value: unknown) => String(value ?? "").replace(/<[^>]*>/g, "").trim();
        collected.push({
          url: info.thumburl ?? info.url,
          page: info.descriptionurl ?? "https://commons.wikimedia.org/",
          title: String(page.title ?? "Imagen de cocina").replace(/^File:/, ""),
          credit: clean(meta.Artist?.value) || "Autor indicado en Wikimedia Commons",
          license: clean(meta.LicenseShortName?.value) || "Consultar licencia",
        });
      }
    } catch (error) {
      console.warn("Kero Chef image search failed", error);
    }
  }
  return collected.slice(0, 6);
}

export function KeroChef({ onBack }: { onBack: () => void }) {
  const recipeFn = useServerFn(keroChefRecipe);
  const [tab, setTab] = useState<ChefTab>("recipe");
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [recipe, setRecipe] = useState<KeroChefRecipeResult | null>(null);
  const [images, setImages] = useState<FoodImage[]>([]);
  const [favorites, setFavorites] = useState<KeroChefRecipeResult[]>([]);
  const [seconds, setSeconds] = useState(300);
  const [remaining, setRemaining] = useState(300);
  const [timerRunning, setTimerRunning] = useState(false);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(FAVORITES_KEY);
      if (stored) setFavorites(JSON.parse(stored));
    } catch { /* Ignore damaged local favorites. */ }
  }, []);

  useEffect(() => {
    if (!timerRunning) return;
    const interval = window.setInterval(() => {
      setRemaining((value) => {
        if (value <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return value - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [timerRunning]);

  const isFavorite = Boolean(recipe && favorites.some((item) => item.title === recipe.title));
  const timerText = useMemo(() => {
    const mm = Math.floor(remaining / 60).toString().padStart(2, "0");
    const ss = (remaining % 60).toString().padStart(2, "0");
    return `${mm}:${ss}`;
  }, [remaining]);

  async function submitRecipe(value = prompt) {
    const request = value.trim();
    if (!request || loading) return;
    setPrompt(request);
    setLoading(true);
    setError("");
    setRecipe(null);
    setImages([]);
    setTab("recipe");
    try {
      const result = await recipeFn({ data: { prompt: request } });
      if (!result.ok) {
        setError(result.error || "No pude preparar la receta. Inténtalo otra vez.");
        return;
      }
      setRecipe(result.value);
      const found = await findFoodImages(result.value.imageQueries);
      setImages(found);
    } catch (cause) {
      console.error("Kero Chef recipe failed", cause);
      setError("No se pudo conectar con Kero Chef. Comprueba tu conexión e inténtalo de nuevo.");
    } finally {
      setLoading(false);
    }
  }

  function toggleFavorite(item: KeroChefRecipeResult) {
    const next = favorites.some((saved) => saved.title === item.title)
      ? favorites.filter((saved) => saved.title !== item.title)
      : [item, ...favorites].slice(0, 40);
    setFavorites(next);
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
  }

  function openFavorite(item: KeroChefRecipeResult) {
    setRecipe(item);
    setPrompt(item.title);
    setImages([]);
    setTab("recipe");
    void findFoodImages(item.imageQueries).then(setImages);
  }

  const tabs = [
    { id: "recipe" as const, label: "Recetas", icon: BookOpen },
    { id: "ingredients" as const, label: "Ingredientes", icon: Leaf },
    { id: "timer" as const, label: "Temporizador", icon: Timer },
    { id: "favorites" as const, label: "Favoritos", icon: Heart },
  ];

  return (
    <main className="kero-chef min-h-dvh overflow-y-auto bg-background text-foreground">
      <header className="sticky top-0 z-20 border-b border-amber-500/15 bg-background/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <Button variant="ghost" size="icon" onClick={onBack} aria-label="Volver a crear web">
              <ArrowLeft />
            </Button>
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-300 to-orange-500 text-white shadow-lg shadow-orange-500/20">
              <ChefHat className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="font-display text-lg font-bold">Kero Chef</h1>
                <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-amber-600">COCINA IA</span>
              </div>
              <p className="text-xs text-muted-foreground">Ideas claras, recetas paso a paso.</p>
            </div>
          </div>
          <div className="hidden items-center gap-2 rounded-full border border-amber-500/20 bg-amber-500/5 px-3 py-1.5 text-xs text-amber-700 sm:flex dark:text-amber-300">
            <Sparkles className="h-3.5 w-3.5" /> Tu asistente de cocina
          </div>
        </div>
        <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-3 pb-2">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" onClick={() => setTab(id)} className={cn(
              "flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition-all",
              tab === id ? "bg-amber-500/15 text-amber-700 shadow-sm dark:text-amber-300" : "text-muted-foreground hover:bg-muted",
            )}>
              <Icon className="h-4 w-4" />{label}
            </button>
          ))}
        </nav>
      </header>

      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 lg:grid-cols-[minmax(0,1fr)_280px]">
        <section className="min-w-0 space-y-5">
          {(tab === "recipe" || tab === "ingredients") && (
            <>
              <div className="rounded-3xl border border-amber-500/20 bg-gradient-to-br from-amber-500/10 via-orange-500/5 to-background p-5 shadow-lg shadow-amber-500/5 sm:p-7">
                <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-amber-700 dark:text-amber-300">
                  {tab === "ingredients" ? <Leaf className="h-4 w-4" /> : <WandSparkles className="h-4 w-4" />}
                  {tab === "ingredients" ? "Cocina con lo que tienes" : "¿Qué estás cocinando hoy?"}
                </div>
                <h2 className="max-w-xl font-display text-2xl font-bold tracking-tight sm:text-3xl">
                  {tab === "ingredients" ? "Dime qué ingredientes tienes." : "¿Qué receta quieres crear o imaginar?"}
                </h2>
                <p className="mt-2 max-w-xl text-sm text-muted-foreground">
                  {tab === "ingredients" ? "Escribe tus ingredientes y crearé una idea con ellos." : "Escribe un plato real o una combinación inventada. Kero también puede imaginar recetas imposibles."}
                </p>
                <form className="mt-5 space-y-3" onSubmit={(event) => { event.preventDefault(); void submitRecipe(); }}>
                  <Textarea value={prompt} onChange={(event) => setPrompt(event.target.value)} placeholder={tab === "ingredients" ? "Ejemplo: tengo arroz, tomate, zanahoria y pollo..." : "Ejemplo: inventa un batido de pollo con nombre propio..."} className="min-h-28 resize-y rounded-2xl border-amber-500/20 bg-background/90 text-base" maxLength={1500} />
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs text-muted-foreground">La receta aparecerá cuando termine la revisión.</span>
                    <Button type="submit" disabled={loading || !prompt.trim()} className="rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-md shadow-orange-500/20 hover:from-amber-600 hover:to-orange-600">
                      {loading ? <><LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> Revisando receta…</> : <><Search className="mr-2 h-4 w-4" /> Enviar</>}
                    </Button>
                  </div>
                </form>
              </div>

              {loading && (
                <div className="rounded-2xl border border-amber-500/20 bg-card p-6">
                  <div className="flex items-center gap-3 text-amber-600 dark:text-amber-300">
                    <LoaderCircle className="h-5 w-5 animate-spin" />
                    <div><p className="font-semibold">Kero está revisando tu receta</p><p className="text-sm text-muted-foreground">Organizando ingredientes, pasos y referencias visuales…</p></div>
                  </div>
                  <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full w-2/3 animate-pulse rounded-full bg-gradient-to-r from-amber-400 to-orange-500" /></div>
                </div>
              )}
              {error && <div role="alert" className="rounded-2xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">{error}</div>}
              {recipe && !loading && (
                <article className="space-y-5">
                  <div className="rounded-3xl border bg-card p-5 shadow-sm sm:p-7">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-amber-600">Tu receta</p>
                        <h2 className="mt-1 font-display text-2xl font-bold sm:text-3xl">{recipe.title}</h2>
                        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{recipe.description}</p>
                        {recipe.isImaginary && <div className="mt-3 rounded-xl border border-violet-500/25 bg-violet-500/5 p-3"><span className="inline-flex rounded-full bg-violet-500/10 px-2.5 py-1 text-xs font-semibold text-violet-700 dark:text-violet-300">Receta imaginaria</span><p className="mt-2 text-sm text-muted-foreground">{recipe.realityNote || "Esta es una creación ficticia, no una receta comprobada para consumir."}</p></div>}
                      </div>
                      <Button variant="outline" size="icon" onClick={() => toggleFavorite(recipe)} aria-label={isFavorite ? "Quitar de favoritos" : "Guardar en favoritos"} className={cn("shrink-0 rounded-xl", isFavorite && "border-rose-400/50 text-rose-500")}>
                        <Heart className={cn("h-4 w-4", isFavorite && "fill-current")} />
                      </Button>
                    </div>
                    <div className="mt-5 flex flex-wrap gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1.5 text-xs"><Clock3 className="h-3.5 w-3.5" />{recipe.totalTime}</span>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1.5 text-xs"><Utensils className="h-3.5 w-3.5" />{recipe.difficulty}</span>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1.5 text-xs"><CookingPot className="h-3.5 w-3.5" />{recipe.servings} porciones</span>
                    </div>
                  </div>

                  <div className="rounded-3xl border bg-card p-5 sm:p-7">
                    <h3 className="flex items-center gap-2 font-display text-xl font-bold"><Leaf className="h-5 w-5 text-emerald-600" /> Ingredientes</h3>
                    <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                      {recipe.ingredients.map((item, index) => <li key={index} className="flex items-start gap-2 text-sm"><span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-amber-500" /><span><strong>{item.amount}</strong> {item.name}</span></li>)}
                    </ul>
                  </div>

                  <div className="rounded-3xl border bg-card p-5 sm:p-7">
                    <h3 className="flex items-center gap-2 font-display text-xl font-bold"><ListChecks className="h-5 w-5 text-amber-600" /> Preparación paso a paso</h3>
                    <ol className="mt-5 space-y-5">
                      {recipe.steps.map((step, index) => <li key={index} className="flex gap-3">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-500/15 text-sm font-bold text-amber-700 dark:text-amber-300">{index + 1}</span>
                        <div className="min-w-0 pt-1"><p className="font-semibold">{step.title}</p><p className="mt-1 text-sm leading-6 text-muted-foreground">{step.instruction}</p>{step.duration && <span className="mt-2 inline-flex items-center gap-1 text-xs text-amber-700 dark:text-amber-300"><Clock3 className="h-3 w-3" />{step.duration}</span>}</div>
                      </li>)}
                    </ol>
                  </div>

                  {recipe.tips.length > 0 && <div className="rounded-3xl border border-emerald-500/20 bg-emerald-500/5 p-5"><h3 className="font-semibold">Consejos de Kero</h3><ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">{recipe.tips.map((tip, index) => <li key={index}>{tip}</li>)}</ul></div>}

                  <div className="rounded-3xl border bg-card p-5 sm:p-7">
                    <div className="flex items-center gap-2"><ImageIcon className="h-5 w-5 text-amber-600" /><h3 className="font-display text-xl font-bold">Imágenes reales de referencia</h3></div>
                    <p className="mt-1 text-xs text-muted-foreground">Fotografías encontradas en Wikimedia Commons. Cada imagen enlaza a su ficha y licencia.</p>
                    {images.length ? <div className="mt-4 grid gap-3 sm:grid-cols-2">{images.map((image, index) => <a key={index} href={image.page} target="_blank" rel="noreferrer" className="group overflow-hidden rounded-2xl border bg-muted/20">
                      <img src={image.url} alt={image.title} loading="lazy" className="aspect-[4/3] w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]" />
                      <div className="p-3"><p className="line-clamp-2 text-xs font-medium">{image.title}</p><p className="mt-1 text-[10px] text-muted-foreground">{image.credit} · {image.license}</p></div>
                    </a>)}</div> : <p className="mt-4 rounded-xl bg-muted/50 p-4 text-sm text-muted-foreground">No se encontraron fotografías para esta búsqueda. La receta está disponible igualmente.</p>}
                  </div>
                  <p className="text-xs leading-5 text-muted-foreground">Seguridad: pide ayuda a una persona adulta para usar cuchillos, cocina, horno o recipientes calientes. Sigue las normas de higiene y cocina los alimentos completamente.</p>
                </article>
              )}
              {!recipe && !loading && !error && <div className="rounded-2xl border border-dashed p-8 text-center"><CookingPot className="mx-auto h-9 w-9 text-amber-500" /><p className="mt-3 font-semibold">Tu próxima receta empieza aquí</p><p className="mt-1 text-sm text-muted-foreground">Escribe un plato o los ingredientes que tienes.</p></div>}
            </>
          )}

          {tab === "timer" && (
            <div className="mx-auto max-w-lg rounded-3xl border border-amber-500/20 bg-gradient-to-br from-amber-500/10 to-background p-6 text-center shadow-lg shadow-amber-500/5 sm:p-9">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-600"><Timer className="h-7 w-7" /></div>
              <h2 className="mt-4 font-display text-2xl font-bold">Temporizador de cocina</h2>
              <p className="mt-1 text-sm text-muted-foreground">Configura el tiempo para tu preparación.</p>
              <div className="my-8 font-mono text-6xl font-bold tabular-nums tracking-tight">{timerText}</div>
              <div className="mx-auto flex max-w-xs items-center gap-2">
                <Input type="number" min="1" max="180" value={Math.floor(seconds / 60)} disabled={timerRunning} onChange={(event) => { const value = Math.max(1, Math.min(180, Number(event.target.value) || 1)); setSeconds(value * 60); setRemaining(value * 60); }} className="text-center" />
                <span className="text-sm text-muted-foreground">minutos</span>
              </div>
              <div className="mt-5 flex justify-center gap-2"><Button onClick={() => setTimerRunning((value) => !value)} disabled={remaining === 0 && timerRunning} className="rounded-xl bg-amber-500 text-white hover:bg-amber-600">{timerRunning ? "Pausar" : "Iniciar"}</Button><Button variant="outline" className="rounded-xl" onClick={() => { setTimerRunning(false); setRemaining(seconds); }}>Reiniciar</Button></div>
              {remaining === 0 && <p className="mt-4 font-semibold text-amber-600">¡Tiempo terminado!</p>}
            </div>
          )}

          {tab === "favorites" && (
            <div className="space-y-4">
              <div><h2 className="font-display text-2xl font-bold">Mis recetas favoritas</h2><p className="mt-1 text-sm text-muted-foreground">Guardadas en este dispositivo.</p></div>
              {favorites.length ? favorites.map((item, index) => <button key={index} type="button" onClick={() => openFavorite(item)} className="flex w-full items-center gap-3 rounded-2xl border bg-card p-4 text-left transition-colors hover:border-amber-500/40"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/10 text-rose-500"><Heart className="h-5 w-5 fill-current" /></span><span className="min-w-0 flex-1"><strong className="block truncate">{item.title}</strong><span className="text-xs text-muted-foreground">{item.totalTime} · {item.difficulty}</span></span><ArrowLeft className="h-4 w-4 rotate-180 text-muted-foreground" /></button>) : <div className="rounded-2xl border border-dashed p-8 text-center"><Heart className="mx-auto h-8 w-8 text-muted-foreground" /><p className="mt-3 font-semibold">Todavía no hay favoritos</p><p className="mt-1 text-sm text-muted-foreground">Abre una receta y toca el corazón para guardarla.</p></div>}
            </div>
          )}
        </section>

        <aside className="hidden space-y-3 lg:block">
          <div className="rounded-2xl border bg-card p-4">
            <div className="flex items-center gap-2 font-semibold"><Sparkles className="h-4 w-4 text-amber-500" /> Herramientas Chef</div>
            <div className="mt-3 space-y-2">
              {tabs.map(({ id, label, icon: Icon }) => <button key={id} type="button" onClick={() => setTab(id)} className={cn("flex w-full items-center gap-3 rounded-xl p-3 text-left text-sm transition-colors", tab === id ? "bg-amber-500/10 text-amber-700 dark:text-amber-300" : "hover:bg-muted")}><Icon className="h-4 w-4" /><span className="font-medium">{label}</span></button>)}
            </div>
          </div>
          <div className="rounded-2xl border border-amber-500/20 bg-amber-500/5 p-4">
            <div className="flex items-center gap-2 font-semibold"><ChefHat className="h-4 w-4 text-amber-600" /> Consejo de cocina</div>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">Lee todos los pasos antes de empezar y prepara los ingredientes con ayuda de una persona adulta cuando haga falta.</p>
          </div>
        </aside>
      </div>
    </main>
  );
}
