import { useEffect, useRef, useState } from "react";
import { Download, Play, RotateCcw, Video, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function KeroVideoCanvas({ imageDataUrl, title }: { imageDataUrl: string; title: string }) {
  const [open, setOpen] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const frameRef = useRef<number | null>(null);

  function drawFrame(progress: number) {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    const image = imageRef.current;
    if (!canvas || !ctx || !image) return;
    const width = canvas.width;
    const height = canvas.height;
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(0, 0, width, height);
    const scale = Math.min((width - 80) / image.width, (height - 48) / image.height);
    const w = image.width * scale;
    const h = image.height * scale;
    const x = (width - w) / 2;
    const y = (height - h) / 2;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, width * Math.max(0, Math.min(1, progress)), height);
    ctx.clip();
    ctx.globalAlpha = Math.min(1, progress * 1.7);
    ctx.drawImage(image, x, y, w, h);
    ctx.restore();
    if (progress < 1) {
      const penX = Math.max(12, Math.min(width - 12, width * progress));
      ctx.fillStyle = "#2563eb";
      ctx.beginPath();
      ctx.arc(penX, height - 16, 8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  useEffect(() => {
    if (!open) return;
    const image = new Image();
    image.onload = () => {
      imageRef.current = image;
      drawFrame(1);
    };
    image.onerror = () => setError("No se pudo cargar la ilustración en el lienzo.");
    image.src = imageDataUrl;
    return () => {
      imageRef.current = null;
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    };
  }, [open, imageDataUrl]);

  function animate(onDone: () => void) {
    const started = performance.now();
    const duration = 3600;
    const step = (now: number) => {
      const progress = Math.min(1, (now - started) / duration);
      drawFrame(progress);
      if (progress < 1) frameRef.current = requestAnimationFrame(step);
      else onDone();
    };
    frameRef.current = requestAnimationFrame(step);
  }

  function preview() {
    if (!imageRef.current) return;
    setError("");
    setPlaying(true);
    drawFrame(0);
    animate(() => setPlaying(false));
  }

  function exportVideo() {
    const canvas = canvasRef.current;
    if (!canvas || !imageRef.current) return;
    if (typeof MediaRecorder === "undefined" || !("captureStream" in canvas)) {
      setError("Este navegador no permite exportar vídeo desde el lienzo. Prueba con Chrome.");
      return;
    }
    setError("");
    const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
      ? "video/webm;codecs=vp9"
      : "video/webm";
    const stream = canvas.captureStream(30);
    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(stream, { mimeType });
    } catch {
      setError("No se pudo iniciar la grabación en este navegador.");
      stream.getTracks().forEach((track) => track.stop());
      return;
    }
    const chunks: BlobPart[] = [];
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.push(event.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: mimeType });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `kero-${title.toLowerCase().replace(/[^a-z0-9-]/g, "-")}.webm`;
      link.click();
      URL.revokeObjectURL(url);
      stream.getTracks().forEach((track) => track.stop());
      setExporting(false);
    };
    setExporting(true);
    recorder.start();
    drawFrame(0);
    animate(() => recorder.stop());
  }

  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setOpen(true)} className="gap-2">
        <Video className="h-4 w-4" /> Crear vídeo
      </Button>
      <Dialog open={open} onOpenChange={(next) => {
        if (!next && frameRef.current !== null) cancelAnimationFrame(frameRef.current);
        setOpen(next);
        setPlaying(false);
      }}>
        <DialogContent className="w-[calc(100%-1rem)] max-w-3xl">
          <DialogHeader>
            <DialogTitle>Canvas de Kero</DialogTitle>
            <DialogDescription>
              Anima esta ilustración y exporta un vídeo sin créditos de IA. La exportación se procesa en tu navegador.
            </DialogDescription>
          </DialogHeader>
          <div className="overflow-hidden rounded-xl border bg-slate-50">
            <canvas ref={canvasRef} width={720} height={480} className="block h-auto w-full" />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button onClick={preview} disabled={playing || exporting || !imageRef.current}>
              {playing ? <RotateCcw className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
              Vista previa
            </Button>
            <Button onClick={exportVideo} disabled={playing || exporting || !imageRef.current}>
              <Download className="h-4 w-4" /> {exporting ? "Exportando…" : "Descargar vídeo"}
            </Button>
            <Button variant="ghost" onClick={() => drawFrame(1)} disabled={playing || exporting}>
              <RotateCcw className="h-4 w-4" /> Reiniciar
            </Button>
          </div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <p className="text-xs text-muted-foreground">Formato WebM. Mantén Kero abierto mientras se exporta.</p>
        </DialogContent>
      </Dialog>
    </>
  );
}
