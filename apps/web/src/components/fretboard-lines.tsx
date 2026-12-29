import type { FretboardGrid } from '@missa/app-core';

/** Escala dos desenhos na tela em relação às unidades do layout. */
export const DIAGRAM_SCALE = 1.2;

/** Cordas, casas e o número da casa inicial: o fundo dos desenhos do violão e do baixo. */
export function FretboardLines({
  grid,
}: {
  grid: Pick<FretboardGrid, 'strings' | 'frets' | 'baseFretLabel'>;
}) {
  return (
    <>
      {grid.frets.map((fret) => (
        <line
          key={`fret-${fret.y}`}
          x1={fret.x1}
          x2={fret.x2}
          y1={fret.y}
          y2={fret.y}
          className={fret.nut ? 'stroke-foreground' : 'stroke-muted-foreground'}
          strokeWidth={fret.nut ? 3 : 0.75}
        />
      ))}
      {grid.strings.map((string) => (
        <line
          key={`string-${string.x}`}
          x1={string.x}
          x2={string.x}
          y1={string.y1}
          y2={string.y2}
          className="stroke-muted-foreground"
          strokeWidth={0.75}
        />
      ))}
      {grid.baseFretLabel && (
        <text
          x={grid.baseFretLabel.x}
          y={grid.baseFretLabel.y}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={8}
          className="fill-muted-foreground"
        >
          {grid.baseFretLabel.text}
        </text>
      )}
    </>
  );
}
