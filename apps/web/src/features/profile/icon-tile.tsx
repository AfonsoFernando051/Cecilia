import type { ReactNode } from 'react';

/** Ícone num quadro com a cor clara da paleta, no começo das linhas do Perfil. É desenho. */
export function IconTile({ children }: { readonly children: ReactNode }) {
  return (
    <span
      aria-hidden
      className="grid size-9 shrink-0 place-items-center rounded-lg bg-secondary text-secondary-foreground"
    >
      {children}
    </span>
  );
}
