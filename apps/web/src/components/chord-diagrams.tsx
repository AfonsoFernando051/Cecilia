import {
  chordDiagramLayout,
  describeChordDiagram,
  useChordShapes,
  useMessages,
} from '@missa/app-core';
import {
  songChordDiagrams,
  type ChordDiagram,
  type Song,
  type SongChordDiagram,
} from '@missa/chords';
import { DiagramStrip } from './diagram-strip';
import { DIAGRAM_SCALE, FretboardLines } from './fretboard-lines';

const MARKER_RADIUS = 2.4;
const MUTED_ARM = 2.4;

export function DiagramFigure({ diagram, label }: { diagram: ChordDiagram; label: string }) {
  const layout = chordDiagramLayout(diagram);
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${layout.width} ${layout.height}`}
      width={layout.width * DIAGRAM_SCALE}
      height={layout.height * DIAGRAM_SCALE}
      className="shrink-0"
    >
      <FretboardLines grid={layout} />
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

/** Passa à forma seguinte do acorde (BR86). A área de toque é o desenho inteiro. */
function ShapeButton({ entry }: { entry: SongChordDiagram }) {
  const t = useMessages().chordDiagrams;
  const { showNextShape } = useChordShapes();
  const { name, chord, shapeNumber, shapeCount } = entry;
  if (!showNextShape || shapeCount < 2) return null;
  return (
    <button
      type="button"
      className="chord-shape"
      aria-label={t.changeShape(name, shapeNumber, shapeCount)}
      onClick={() => showNextShape(chord)}
    >
      {t.shape(shapeNumber, shapeCount)}
    </button>
  );
}

/** Desenhos dos acordes da música no violão, numa faixa que rola na horizontal. */
export function ChordDiagrams({ song }: { song: Song }) {
  const t = useMessages();
  const { chosen } = useChordShapes();
  return (
    <DiagramStrip
      label={t.chordDiagrams.title}
      entries={songChordDiagrams(song, chosen).map((entry) => ({
        name: entry.name,
        figure: <DiagramFigure diagram={entry.diagram} label={describeChordDiagram(entry, t)} />,
        action: <ShapeButton entry={entry} />,
      }))}
    />
  );
}
