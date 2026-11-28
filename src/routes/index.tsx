import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { ArrowRight } from "lucide-react";

import { KeroLogo } from "@/components/KeroLogo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AGE_STORAGE_KEY, MIN_AGE, evaluateAge } from "@/lib/age-gate";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Bienvenido a Kero — Verificación de edad" },
      {
        name: "description",
        content: "Kero es para usuarios de 10 años o más. Indica tu edad para entrar.",
      },
      { property: "og:title", content: "Bienvenido a Kero" },
      {
        property: "og:description",
        content: "Webs complejas y honestas. Para usuarios de +10 y +18 años.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Welcome,
});

function Welcome() {
  const navigate = useNavigate();
  const [age, setAge] = useState("");
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const result = evaluateAge(age);
    if (result.status === "invalid") {
      setError("Escribe una edad válida, solo con números.");
      return;
    }
    if (result.status === "too-young") {
      setError(`Kero es para usuarios de ${MIN_AGE} años o más. Vuelve cuando los cumplas.`);
      return;
    }
    sessionStorage.setItem(AGE_STORAGE_KEY, result.status);
    navigate({ to: "/inicio" });
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4 py-12">
      <div className="pointer-events-none absolute inset-0 bg-grid opacity-60 [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />
      <div className="pointer-events-none absolute inset-0 bg-hero" />
      <div
        aria-hidden="true"
        className="age-gate-background-frame pointer-events-none absolute inset-3 z-[1] rounded-2xl sm:inset-5"
      />

      <div className="relative w-full max-w-md">
        <div className="flex flex-col items-center text-center">
          <KeroLogo eager className="h-32 w-32 drop-shadow-sm" />
          <p className="mt-2 font-mono text-xs uppercase tracking-[0.3em] text-muted-foreground">
            Kero
          </p>
        </div>

        <div className="mt-8 rounded-xl border bg-card p-8 shadow-card">
          <h1 className="text-center text-3xl font-bold text-foreground">Bienvenido a Kero</h1>
          <p className="mt-3 text-center text-sm leading-relaxed text-muted-foreground">
            Esta web es para usuarios de <strong className="text-foreground">10 años</strong> o{" "}
            <strong className="text-foreground">18 años</strong> en adelante. Si tienes entre 10 y
            17, te recomendamos navegar con un adulto.
          </p>

          <div className="mt-5 flex justify-center gap-2">
            <span className="rounded-md border border-primary/30 bg-accent px-3 py-1 font-mono text-sm font-medium text-accent-foreground">
              +10
            </span>
            <span className="rounded-md border border-primary/30 bg-accent px-3 py-1 font-mono text-sm font-medium text-accent-foreground">
              +18
            </span>
          </div>

          <form onSubmit={handleSubmit} className="mt-7 space-y-4" noValidate>
            <div className="space-y-2">
              <Label htmlFor="age">Tu edad</Label>
              <Input
                id="age"
                inputMode="numeric"
                autoComplete="off"
                placeholder="Ej. 16"
                value={age}
                maxLength={3}
                onChange={(e) => {
                  setAge(e.target.value.replace(/[^\d]/g, ""));
                  setError(null);
                }}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? "age-error" : undefined}
                className="h-12 text-center text-lg"
              />
              {error && (
                <p id="age-error" role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              )}
            </div>
            <Button type="submit" size="lg" className="h-12 w-full text-base">
              Entrar <ArrowRight className="ml-1 h-4 w-4" />
            </Button>
          </form>
        </div>

        <p className="mt-6 text-center text-xs text-muted-foreground">
          No guardamos tu edad en ningún servidor. Solo se usa en este navegador para dejarte pasar.
        </p>
      </div>
    </main>
  );
}
