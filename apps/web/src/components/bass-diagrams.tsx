import { bassDiagramLayout, describeBassDiagram, useMessages } from '@missa/app-core';
import {
  songBassDiagrams,
  type BassInstrument,
  type Song,
  type SongBassDiagram,
} from '@missa/chords';
import { DiagramStrip } from './diagram-strip';
import { DIAGRAM_SCALE, FretboardLines } from './fretboard-lines';

/** As notas do acorde no braço do baixo: cheia a que o baixo toca, vazadas as outras. */
export function BassDiagramFigure({ entry }: { entry: SongBassDiagram }) {
  const t = useMessages();
  const layout = bassDiagramLayout(entry.diagram);
  return (
    <svg
      role="img"
      aria-label={describeBassDiagram(entry, t)}
      viewBox={`0 0 ${layout.width} ${layout.height}`}
      width={layout.width * DIAGRAM_SCALE}
      height={layout.height * DIAGRAM_SCALE}
      className="shrink-0"
    >
      <FretboardLines grid={layout} />
      {layout.dots.map((dot) => (
        <g key={`${dot.cx}-${dot.cy}`}>
          <circle
            cx={dot.cx}
            cy={dot.cy}
            r={dot.r}
            strokeWidth={1}
            className={
              dot.played ? 'fill-foreground stroke-foreground' : 'fill-background stroke-foreground'
            }
          />
          <text
            x={dot.cx}
            y={dot.cy}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={7}
            fontWeight={700}
            className={dot.played ? 'fill-background' : 'fill-foreground'}
          >
            {t.bassDiagrams.degreeShort(dot.degree)}
          </text>
        </g>
      ))}
      {layout.stringLabels.map((label) => (
        <text
          key={label.x}
          x={label.x}
          y={label.y}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={7}
          className="fill-muted-foreground"
        >
          {label.text}
        </text>
      ))}
    </svg>
  );
}

/** Desenhos dos acordes da música no baixo, com a legenda dos graus. */
export function BassDiagrams({ song, instrument }: { song: Song; instrument: BassInstrument }) {
  const t = useMessages();
  const entries = songBassDiagrams(song, instrument);
  if (entries.length === 0) return null;
  return (
    <div className="grid min-w-0 gap-2">
      <DiagramStrip
        label={t.bassDiagrams.title}
        entries={entries.map((entry) => ({
          name: entry.name,
          figure: <BassDiagramFigure entry={entry} />,
        }))}
      />
      <p className="text-sm text-muted-foreground">{t.bassDiagrams.legend}</p>
    </div>
  );
}
