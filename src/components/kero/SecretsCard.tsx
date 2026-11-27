import { useState, type FormEvent } from "react";
import { KeyRound, Lock } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { KeroSecret } from "@/lib/kero-secrets";

export type SecretRequest = { provider: string; name: string; reason: string };

export function SecretsCard({
  requests,
  onSave,
  onSkip,
}: {
  requests: SecretRequest[];
  onSave: (secrets: KeroSecret[]) => void;
  onSkip: () => void;
}) {
  const [values, setValues] = useState(() =>
    requests.map((r) => ({ provider: r.provider, name: r.name, value: "" })),
  );

  function update(index: number, patch: Partial<KeroSecret>) {
    setValues((current) => current.map((v, i) => (i === index ? { ...v, ...patch } : v)));
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const filled = values
      .map((v) => ({ provider: v.provider.trim() || "Proveedor", name: v.name, value: v.value.trim() }))
      .filter((v) => v.value);
    onSave(filled);
  }

  const anyFilled = values.some((v) => v.value.trim());

  return (
    <form onSubmit={handleSubmit} className="rounded-lg border bg-card p-4 shadow-card">
      <div className="flex items-center gap-2">
        <KeyRound className="h-4 w-4 text-primary" />
        <h3 className="font-display text-base font-bold">Kero necesita una clave</h3>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        Pon el nombre del proveedor y tu clave. Kero la guarda como secreto y decide cuándo usarla.
      </p>

      <div className="mt-4 space-y-4">
        {requests.map((r, i) => (
          <div key={r.name} className="space-y-2 rounded-md border bg-background p-3">
            <p className="text-xs text-muted-foreground">{r.reason}</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor={`provider-${r.name}`} className="text-xs">
                  Proveedor
                </Label>
                <Input
                  id={`provider-${r.name}`}
                  value={values[i]?.provider ?? ""}
                  onChange={(e) => update(i, { provider: e.target.value })}
                  placeholder="Ej. OpenWeather"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor={`value-${r.name}`} className="text-xs">
                  Clave
                </Label>
                <Input
                  id={`value-${r.name}`}
                  type="password"
                  autoComplete="off"
                  value={values[i]?.value ?? ""}
                  onChange={(e) => update(i, { value: e.target.value })}
                  placeholder="Pega tu clave"
                />
              </div>
            </div>
            <p className="font-mono text-[11px] text-muted-foreground">Se guardará como {r.name}</p>
          </div>
        ))}
      </div>

      <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed text-muted-foreground">
        <Lock className="mt-0.5 h-3 w-3 shrink-0" />
        Tus claves se guardan solo en este navegador. La web las puede leer, así que usa solo claves
        públicas o publicables.
      </p>

      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onSkip}>
          Seguir sin clave
        </Button>
        <Button type="submit" size="sm" disabled={!anyFilled}>
          Guardar y seguir
        </Button>
      </div>
    </form>
  );
}
