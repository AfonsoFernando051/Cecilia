"use client";

import { Minus, Plus } from "lucide-react";

import { transposeKey } from "@/domain/chordpro";
import { cn } from "@/lib/utils";

export interface KeyStepperProps {
  /** Tom usado neste evento, ex.: "E". */
  value: string;
  /** Tom original da música na biblioteca, ex.: "D". */
  originalKey: string;
  onChange: (nextKey: string) => void;
  /** Entra nos rótulos acessíveis: "Tom de Vem, Senhor, com Tua Paz". */
  songTitle: string;
  /** touch = 44 px (mobile e modo músico); compact = 32 px (listas no desktop). */
  size?: "touch" | "compact";
  className?: string;
}

/** Controle − tom + do canvas. Muda só o tom do evento, nunca o tom original. */
export function KeyStepper({ value, originalKey, onChange, songTitle, size = "touch", className }: KeyStepperProps) {
  const touch = size === "touch";
  const changed = value !== originalKey;
  const stepClass = cn(
    "inline-flex shrink-0 items-center justify-center transition-colors hover:bg-accent",
    touch ? "size-11 rounded-xl text-foreground" : "size-8 rounded-md text-muted-foreground hover:text-foreground",
  );
  const iconClass = touch ? "size-5" : "size-4";

  return (
    <div
      role="group"
      aria-label={`Tom de ${songTitle}`}
      className={cn("inline-flex items-center", touch ? "rounded-xl bg-muted" : "rounded-lg border bg-card", className)}
    >
      <button type="button" className={stepClass} aria-label="Baixar meio tom" onClick={() => onChange(transposeKey(value, -1))}>
        <Minus aria-hidden="true" className={iconClass} strokeWidth={1.75} />
      </button>
      <span
        aria-live="polite"
        className={cn(
          "inline-flex items-center justify-center font-mono font-bold",
          touch ? "min-w-14 text-base" : "h-6 min-w-10 rounded-md text-sm",
          changed && "text-key-changed-foreground",
          changed && !touch && "bg-key-changed",
        )}
      >
        <span className="sr-only">Tom </span>
        {value}
        {changed ? <span className="sr-only">, original {originalKey}</span> : null}
      </span>
      <button type="button" className={stepClass} aria-label="Subir meio tom" onClick={() => onChange(transposeKey(value, 1))}>
        <Plus aria-hidden="true" className={iconClass} strokeWidth={1.75} />
      </button>
    </div>
  );
}
