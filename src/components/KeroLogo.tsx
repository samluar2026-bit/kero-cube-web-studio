import logo from "@/assets/kero-logo.png";
import { cn } from "@/lib/utils";

export function KeroLogo({ className, eager }: { className?: string; eager?: boolean }) {
  return (
    <img
      src={logo}
      alt="Logo de Kero: una mano azul sosteniendo un cubo"
      width={761}
      height={761}
      loading={eager ? "eager" : "lazy"}
      className={cn("object-contain", className)}
    />
  );
}
