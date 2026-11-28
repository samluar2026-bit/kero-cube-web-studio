import { BookOpen, ChevronDown, Code, Hand, Search } from "lucide-react";
import { useState } from "react";

import logo from "@/assets/kero-logo.png";
import { Shimmer } from "@/components/ai-elements/shimmer";
import type { KeroTouch, TouchKind } from "@/lib/kero-touches";
import { cn } from "@/lib/utils";

const QUADS = [
  { clip: "inset(0 50% 50% 0)", to: "-3px,-3px" },
  { clip: "inset(0 0 50% 50%)", to: "3px,-3px" },
  { clip: "inset(50% 50% 0 0)", to: "-3px,3px" },
  { clip: "inset(50% 0 0 50%)", to: "3px,3px" },
];

/** Kero's logo split into four pieces that drift apart and back. */
export function ExplodedLogo({ active }: { active: boolean }) {
  return (
    <span className="relative inline-block h-7 w-7 shrink-0" aria-label="Logo de Kero despiezado">
      {QUADS.map((q) => (
        <img
          key={q.clip}
          src={logo}
          alt=""
          className={cn("absolute inset-0 h-full w-full object-contain", active && "kero-explode")}
          style={{ clipPath: q.clip, ["--kero-to" as string]: `translate(${q.to})` }}
        />
      ))}
    </span>
  );
}

function TouchIcon({ kind }: { kind: TouchKind }) {
  const box = "relative flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-background text-primary";
  if (kind === "search") return <span className={box}><Search className="h-3.5 w-3.5" /></span>;
  if (kind === "code")
    return (
      <span className={box}>
        <Code className="h-3.5 w-3.5" />
        <span className="absolute h-px w-4 -rotate-45 bg-current" />
      </span>
    );
  if (kind === "read")
    return (
      <span className={box}>
        <BookOpen className="h-3.5 w-3.5" />
        <Hand className="absolute -bottom-1 -right-1 h-3 w-3" />
      </span>
    );
  return (
    <span className={box}>
      <BookOpen className="h-3.5 w-3.5" />
      <Search className="absolute -bottom-1 -right-1 h-3 w-3" />
    </span>
  );
}

export function FinishingTouches({ touches, shown, done }: { touches: KeroTouch[]; shown: number; done: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2.5 py-1">
        <ExplodedLogo active={!done} />
        {done ? (
          <span className="text-sm font-medium">Toques finales hechos</span>
        ) : (
          <Shimmer as="span" className="text-sm font-medium">Haciendo los toques…</Shimmer>
        )}
      </div>
      <div className="overflow-hidden rounded-lg border bg-muted">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="flex w-full items-center justify-between px-3 py-2 text-xs font-medium text-muted-foreground"
        >
          Detalles
          <ChevronDown className={cn("h-4 w-4 transition-transform duration-300", open && "rotate-180")} />
        </button>
        <div className={cn("grid transition-[grid-template-rows] duration-300 ease-out", open ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
          <ul className="min-h-0 space-y-1.5 overflow-hidden px-3">
            {touches.slice(0, shown).map((t, i) => (
              <li key={`${t.kind}-${i}`} className="kero-rise grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2 pb-1.5 last:pb-3">
                <TouchIcon kind={t.kind} />
                <span className="min-w-0 text-xs">
                  <span className="font-semibold">{t.name}</span>{" "}
                  <span className="truncate text-muted-foreground">{t.detail}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
