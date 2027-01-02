import {
  chordDiagramLayout,
  describeChordDiagram,
  useChordShapes,
  useMessages,
} from '@missa/app-core';
import { songChordDiagrams, type ChordDiagram, type Song } from '@missa/chords';
import Svg, { Circle, Path, Rect, Text as SvgText } from 'react-native-svg';
import { useTheme } from '../theme/theme';
import { DiagramStrip } from './diagram-strip';
import { DIAGRAM_SCALE, FretboardLines } from './fretboard-lines';

const MARKER_RADIUS = 2.4;
const MUTED_ARM = 2.4;

export function DiagramFigure({ diagram, label }: { diagram: ChordDiagram; label: string }) {
  const { colors } = useTheme();
  const layout = chordDiagramLayout(diagram);
  return (
    <Svg
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      viewBox={`0 0 ${layout.width} ${layout.height}`}
      width={layout.width * DIAGRAM_SCALE}
      height={layout.height * DIAGRAM_SCALE}
    >
      <FretboardLines grid={layout} />
      {layout.barre && (
        <Rect
          x={layout.barre.x1 - layout.barre.height / 2}
          y={layout.barre.y - layout.barre.height / 2}
          width={layout.barre.x2 - layout.barre.x1 + layout.barre.height}
          height={layout.barre.height}
          rx={layout.barre.height / 2}
          fill={colors.foreground}
        />
      )}
      {layout.dots.map((dot) => (
        <Circle key={`dot-${dot.cx}`} cx={dot.cx} cy={dot.cy} r={dot.r} fill={colors.foreground} />
      ))}
      {layout.dots.map((dot) => (
        <SvgText
          key={`finger-${dot.cx}`}
          x={dot.cx}
          y={dot.cy}
          textAnchor="middle"
          alignmentBaseline="central"
          fontSize={7}
          fontWeight="bold"
          fill={colors.background}
        >
          {String(dot.finger)}
        </SvgText>
      ))}
      {layout.markers.map((marker) =>
        marker.kind === 'muted' ? (
          <Path
            key={`marker-${marker.x}`}
            d={`M${marker.x - MUTED_ARM} ${marker.y - MUTED_ARM}L${marker.x + MUTED_ARM} ${marker.y + MUTED_ARM}M${marker.x + MUTED_ARM} ${marker.y - MUTED_ARM}L${marker.x - MUTED_ARM} ${marker.y + MUTED_ARM}`}
            stroke={colors.mutedForeground}
            strokeWidth={1}
          />
        ) : (
          <Circle
            key={`marker-${marker.x}`}
            cx={marker.x}
            cy={marker.y}
            r={MARKER_RADIUS}
            fill={marker.kind === 'bass' ? colors.foreground : 'none'}
            stroke={marker.kind === 'bass' ? 'none' : colors.mutedForeground}
            strokeWidth={1}
          />
        ),
      )}
    </Svg>
  );
}

/** Desenhos dos acordes da música no violão, numa faixa que rola na horizontal. */
export function ChordDiagrams({ song }: { song: Song }) {
  const t = useMessages();
  const { chosen, showNextShape } = useChordShapes();
  return (
    <DiagramStrip
      label={t.chordDiagrams.title}
      entries={songChordDiagrams(song, chosen).map((entry) => ({
        name: entry.name,
        figure: <DiagramFigure diagram={entry.diagram} label={describeChordDiagram(entry, t)} />,
        action:
          showNextShape && entry.shapeCount > 1
            ? {
                text: t.chordDiagrams.shape(entry.shapeNumber, entry.shapeCount),
                label: t.chordDiagrams.changeShape(entry.name, entry.shapeNumber, entry.shapeCount),
                onPress: () => showNextShape(entry.chord),
              }
            : null,
      }))}
    />
  );
}
