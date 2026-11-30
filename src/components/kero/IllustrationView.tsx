import { useState } from "react";
import { Download, Maximize2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { KeroIllustration } from "@/lib/kero-illustrations";
import { KeroVideoCanvas } from "./KeroVideoCanvas";

export function IllustrationView({ illustration }: { illustration: KeroIllustration }) {
  const [open, setOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function downloadPng() {
    setExporting(true);
    setError(null);
    try {
      const image = new Image();
      image.src = illustration.dataUrl;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = 2160;
      canvas.height = 1440;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("No se pudo preparar la imagen.");
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("No se pudo descargar la imagen.");
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${illustration.title.replace(/[^a-z0-9áéíóúñ -]/gi, "").trim() || "kero"}.png`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setError("No se pudo exportar el PNG. Vuelve a intentarlo.");
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="space-y-3 rounded-lg border bg-card p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="min-w-0 break-words text-sm font-semibold">{illustration.title}</p>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" aria-label="Ampliar ilustración" title="Ampliar ilustración" onClick={() => setOpen(true)}><Maximize2 className="h-4 w-4" /></Button>
          <Button variant="ghost" size="icon" aria-label="Descargar PNG" title="Descargar PNG · 2160 × 1440" disabled={exporting} onClick={() => void downloadPng()}><Download className="h-4 w-4" /></Button>
          <KeroVideoCanvas imageDataUrl={illustration.dataUrl} title={illustration.title} />
        </div>
      </div>
      <img src={illustration.dataUrl} alt={`Ilustración de ${illustration.title}`} width={720} height={480} className="aspect-[3/2] w-full rounded object-contain" />
      <span className="font-mono text-[11px] text-muted-foreground">SVG original · 0 créditos Kero · usa cuota del modelo</span>
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-5xl p-4 pt-12">
          <DialogTitle>{illustration.title}</DialogTitle>
          <DialogDescription>Ilustración SVG</DialogDescription>
          <img src={illustration.dataUrl} alt={illustration.title} className="max-h-[65dvh] w-full object-contain" />
          <Button variant="outline" disabled={exporting} onClick={() => void downloadPng()}><Download className="h-4 w-4" />{exporting ? "Preparando PNG…" : "Descargar PNG"}</Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}