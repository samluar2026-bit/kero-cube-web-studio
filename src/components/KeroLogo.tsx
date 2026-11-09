import logo from "@/assets/kero-logo.png";
import { cn } from "@/lib/utils";

export function KeroLogo({ className, eager }: { className?: string; eager?: boolean }) {
  return (
    <img
      src={logo}
      alt="Logo de Kero: una mano azul sosteniendo un cubo"
      width={1024}
      height={1024}
      loading={eager ? "eager" : "lazy"}
      className={cn("object-contain", className)}
    />
  );
}
