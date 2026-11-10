import { useState, type FormEvent } from "react";
import { KeyRound, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { KeroSecret } from "@/lib/kero-secrets";

export function SecretsDialog({
  secrets,
  onAdd,
  onRemove,
}: {
  secrets: KeroSecret[];
  onAdd: (secret: KeroSecret) => void;
  onRemove: (name: string) => void;
}) {
  const [provider, setProvider] = useState("");
  const [name, setName] = useState("");
  const [value, setValue] = useState("");

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const cleanName = name.toUpperCase().replace(/[^A-Z0-9_]/g, "_").slice(0, 80);
    if (!cleanName || !value.trim()) return;
    onAdd({ provider: provider.trim() || "Proveedor", name: cleanName, value: value.trim() });
    setProvider("");
    setName("");
    setValue("");
  }

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <KeyRound /> Secretos{secrets.length ? ` (${secrets.length})` : ""}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Secretos de tus webs</DialogTitle>
          <DialogDescription>
            Claves de proveedores que Kero puede usar en tus webs. Se guardan solo en este navegador.
          </DialogDescription>
        </DialogHeader>

        {secrets.length > 0 ? (
          <ul className="divide-y rounded-md border">
            {secrets.map((s) => (
              <li key={s.name} className="flex items-center justify-between gap-3 px-3 py-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{s.provider}</p>
                  <p className="truncate font-mono text-xs text-muted-foreground">
                    {s.name} · ••••{s.value.slice(-4)}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Borrar ${s.name}`}
                  onClick={() => onRemove(s.name)}
                >
                  <Trash2 />
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-md border border-dashed p-4 text-center text-sm text-muted-foreground">
            Todavía no tienes secretos guardados.
          </p>
        )}

        <form onSubmit={handleSubmit} className="space-y-3 border-t pt-4">
          <p className="text-sm font-medium">Añadir un secreto</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="secret-provider" className="text-xs">Proveedor</Label>
              <Input id="secret-provider" value={provider} onChange={(e) => setProvider(e.target.value)} placeholder="Ej. Mapbox" />
            </div>
            <div className="space-y-1">
              <Label htmlFor="secret-name" className="text-xs">Nombre</Label>
              <Input id="secret-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="MAPBOX_TOKEN" className="font-mono" />
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor="secret-value" className="text-xs">Clave</Label>
            <Input id="secret-value" type="password" autoComplete="off" value={value} onChange={(e) => setValue(e.target.value)} placeholder="Pega tu clave" />
          </div>
          <div className="flex justify-end">
            <Button type="submit" size="sm" disabled={!name.trim() || !value.trim()}>
              Guardar
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
