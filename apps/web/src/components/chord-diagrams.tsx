import { chordDiagramLayout, describeChordDiagram, useMessages } from '@missa/app-core';
import { songChordDiagrams, type ChordDiagram, type Song } from '@missa/chords';

/** Escala dos desenhos na tela em relação às unidades do layout. */
const SCALE = 1.2;
const MARKER_RADIUS = 2.4;
const MUTED_ARM = 2.4;

export function DiagramFigure({ diagram, label }: { diagram: ChordDiagram; label: string }) {
  const layout = chordDiagramLayout(diagram);
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${layout.width} ${layout.height}`}
      width={layout.width * SCALE}
      height={layout.height * SCALE}
      className="shrink-0"
    >
      {layout.frets.map((fret) => (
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
      {layout.strings.map((string) => (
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
      {layout.baseFretLabel && (
        <text
          x={layout.baseFretLabel.x}
          y={layout.baseFretLabel.y}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={8}
          className="fill-muted-foreground"
        >
          {layout.baseFretLabel.text}
        </text>
      )}
      {layout.barre && (
        <rect
          x={layout.barre.x1 - layout.barre.height / 2}
          y={layout.barre.y - layout.barre.height / 2}
          width={layout.barre.x2 - layout.barre.x1 + layout.barre.height}
          height={layout.barre.height}
          rx={layout.barre.height / 2}
          className="fill-foreground"
        />
      )}
      {layout.dots.map((dot) => (
        <g key={`dot-${dot.cx}`}>
          <circle cx={dot.cx} cy={dot.cy} r={dot.r} className="fill-foreground" />
          <text
            x={dot.cx}
            y={dot.cy}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={7}
            fontWeight={700}
            className="fill-background"
          >
            {dot.finger}
          </text>
        </g>
      ))}
      {layout.markers.map((marker) =>
        marker.kind === 'muted' ? (
          <path
            key={`marker-${marker.x}`}
            d={`M${marker.x - MUTED_ARM} ${marker.y - MUTED_ARM}L${marker.x + MUTED_ARM} ${marker.y + MUTED_ARM}M${marker.x + MUTED_ARM} ${marker.y - MUTED_ARM}L${marker.x - MUTED_ARM} ${marker.y + MUTED_ARM}`}
            className="stroke-muted-foreground"
            strokeWidth={1}
          />
        ) : (
          <circle
            key={`marker-${marker.x}`}
            cx={marker.x}
            cy={marker.y}
            r={MARKER_RADIUS}
            className={
              marker.kind === 'bass' ? 'fill-foreground' : 'fill-none stroke-muted-foreground'
            }
            strokeWidth={marker.kind === 'bass' ? 0 : 1}
          />
        ),
      )}
    </svg>
  );
}

/** Desenhos dos acordes da música no violão, numa faixa que rola na horizontal. */
export function ChordDiagrams({ song }: { song: Song }) {
  const t = useMessages();
  const entries = songChordDiagrams(song);
  if (entries.length === 0) return null;
  return (
    // Focável para rolar pelo teclado quando a faixa não cabe na tela.
    <section aria-label={t.chordDiagrams.title} tabIndex={0} className="chord-diagrams">
      <ul className="flex gap-4">
        {entries.map((entry) => (
          <li key={entry.name} className="grid shrink-0 justify-items-center gap-1">
            <span aria-hidden className="chord-diagram-name font-mono font-bold text-chord">
              {entry.name}
            </span>
            <DiagramFigure diagram={entry.diagram} label={describeChordDiagram(entry, t)} />
          </li>
        ))}
      </ul>
    </section>
  );
}
