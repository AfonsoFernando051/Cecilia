import { cn } from '../../lib/utils';

/**
 * Marca do handoff: uma nota musical cuja haste forma uma cruz. Segue a paleta escolhida, igual
 * no claro e no escuro; é decorativa porque o nome do produto aparece em texto ao lado.
 */
export function LogoMark({ size = 28, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      aria-hidden="true"
      focusable="false"
      className={cn('shrink-0', className)}
    >
      <rect width="28" height="28" rx="8" fill="var(--mm-logo-background)" />
      <path d="M16 6.5v13" stroke="var(--mm-logo-mark)" strokeWidth="2" strokeLinecap="round" />
      <path d="M11.5 10.5h9" stroke="var(--mm-logo-mark)" strokeWidth="2" strokeLinecap="round" />
      <ellipse
        cx="12.6"
        cy="20"
        rx="3.6"
        ry="2.7"
        transform="rotate(-20 12.6 20)"
        fill="var(--mm-logo-mark)"
      />
    </svg>
  );
}
