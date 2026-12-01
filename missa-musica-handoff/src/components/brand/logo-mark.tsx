import { cn } from "@/lib/utils";

interface LogoMarkProps {
  size?: number;
  className?: string;
}

/**
 * Marca do Missa Música: uma nota musical cuja haste forma uma cruz.
 * Mantém verde e dourado nos dois temas; é decorativa porque o nome
 * do produto sempre aparece em texto ao lado.
 */
export function LogoMark({ size = 28, className }: LogoMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      aria-hidden="true"
      focusable="false"
      className={cn("shrink-0", className)}
    >
      <rect width="28" height="28" rx="8" fill="var(--brand-primary)" />
      <path d="M16 6.5v13" stroke="var(--gold)" strokeWidth="2" strokeLinecap="round" />
      <path d="M11.5 10.5h9" stroke="var(--gold)" strokeWidth="2" strokeLinecap="round" />
      <ellipse cx="12.6" cy="20" rx="3.6" ry="2.7" transform="rotate(-20 12.6 20)" fill="var(--gold)" />
    </svg>
  );
}
