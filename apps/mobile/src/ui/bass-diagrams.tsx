import { bassDiagramLayout, describeBassDiagram, useMessages } from '@missa/app-core';
import {
  songBassDiagrams,
  type BassInstrument,
  type Song,
  type SongBassDiagram,
} from '@missa/chords';
import { View } from 'react-native';
import Svg, { Circle, Text as SvgText } from 'react-native-svg';
import { useTheme } from '../theme/theme';
import { DiagramStrip } from './diagram-strip';
import { DIAGRAM_SCALE, FretboardLines } from './fretboard-lines';
import { Muted } from './text';

/** As notas do acorde no braço do baixo: cheia a que o baixo toca, vazadas as outras. */
export function BassDiagramFigure({ entry }: { entry: SongBassDiagram }) {
  const t = useMessages();
  const { colors } = useTheme();
  const layout = bassDiagramLayout(entry.diagram);
  return (
    <Svg
      accessible
      accessibilityRole="image"
      accessibilityLabel={describeBassDiagram(entry, t)}
      viewBox={`0 0 ${layout.width} ${layout.height}`}
      width={layout.width * DIAGRAM_SCALE}
      height={layout.height * DIAGRAM_SCALE}
    >
      <FretboardLines grid={layout} />
      {layout.dots.map((dot) => (
        <Circle
          key={`dot-${dot.cx}-${dot.cy}`}
          cx={dot.cx}
          cy={dot.cy}
          r={dot.r}
          stroke={colors.foreground}
          strokeWidth={1}
          fill={dot.played ? colors.foreground : colors.background}
        />
      ))}
      {layout.dots.map((dot) => (
        <SvgText
          key={`degree-${dot.cx}-${dot.cy}`}
          x={dot.cx}
          y={dot.cy}
          textAnchor="middle"
          alignmentBaseline="central"
          fontSize={7}
          fontWeight="bold"
          fill={dot.played ? colors.background : colors.foreground}
        >
          {t.bassDiagrams.degreeShort(dot.degree)}
        </SvgText>
      ))}
      {layout.stringLabels.map((label) => (
        <SvgText
          key={`string-label-${label.x}`}
          x={label.x}
          y={label.y}
          textAnchor="middle"
          alignmentBaseline="central"
          fontSize={7}
          fill={colors.mutedForeground}
        >
          {label.text}
        </SvgText>
      ))}
    </Svg>
  );
}

/** Desenhos dos acordes da música no baixo, com a legenda dos graus. */
export function BassDiagrams({ song, instrument }: { song: Song; instrument: BassInstrument }) {
  const t = useMessages();
  const { spacing } = useTheme();
  const entries = songBassDiagrams(song, instrument);
  if (entries.length === 0) return null;
  return (
    <View style={{ gap: spacing[2] }}>
      <DiagramStrip
        label={t.bassDiagrams.title}
        entries={entries.map((entry) => ({
          name: entry.name,
          figure: <BassDiagramFigure entry={entry} />,
        }))}
      />
      <Muted>{t.bassDiagrams.legend}</Muted>
    </View>
  );
}
