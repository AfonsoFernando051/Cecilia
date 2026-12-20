import { cn } from '../../lib/utils';

/** Tubos do órgão do ícone, da esquerda para a direita: x, topo e altura (viewBox 28). */
const PIPES = [
  { x: 8.6, y: 13.4, height: 7 },
  { x: 11.6, y: 11.2, height: 9.2 },
  { x: 14.6, y: 9.2, height: 11.2 },
  { x: 17.6, y: 12.2, height: 8.2 },
] as const;

/**
 * Marca do Cecília: o órgão de Santa Cecília, do ícone do aplicativo, dentro do halo. Segue a
 * paleta escolhida, igual no claro e no escuro; é decorativa porque o nome do produto aparece em
 * texto ao lado. O ícone completo (o medalhão) fica no login, onde há espaço para ele.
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
      <circle cx="14" cy="14" r="10.6" fill="none" stroke="var(--mm-logo-mark)" strokeWidth="1.3" />
      <path
        d="M8.8 11.6a5.2 5.2 0 0 1 10.4 0"
        fill="none"
        stroke="var(--mm-logo-mark)"
        strokeWidth="1"
        strokeLinecap="round"
      />
      {PIPES.map((pipe) => (
        <rect
          key={pipe.x}
          data-pipe=""
          x={pipe.x}
          y={pipe.y}
          width="1.9"
          height={pipe.height}
          rx="0.8"
          fill="var(--mm-logo-mark)"
        />
      ))}
      <path
        d="M8 20.9h12"
        stroke="var(--mm-logo-mark)"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
    </svg>
  );
}
