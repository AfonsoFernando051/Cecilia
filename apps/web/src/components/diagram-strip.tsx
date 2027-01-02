import type { ReactNode } from 'react';

interface DiagramStripProps {
  readonly label: string;
  readonly entries: readonly {
    readonly name: string;
    readonly figure: ReactNode;
    /** O que dá para fazer com o desenho, embaixo dele. */
    readonly action?: ReactNode;
  }[];
}

/** Um desenho por acorde da música, numa faixa que rola na horizontal. */
export function DiagramStrip({ label, entries }: DiagramStripProps) {
  if (entries.length === 0) return null;
  return (
    // Focável para rolar pelo teclado quando a faixa não cabe na tela.
    <section aria-label={label} tabIndex={0} className="chord-diagrams">
      <ul className="flex gap-4">
        {entries.map((entry) => (
          <li key={entry.name} className="relative grid shrink-0 justify-items-center gap-1">
            <span aria-hidden className="chord-diagram-name font-mono font-bold text-chord">
              {entry.name}
            </span>
            {entry.figure}
            {entry.action}
          </li>
        ))}
      </ul>
    </section>
  );
}
