import { chordDiagramLayout, describeChordDiagram, useMessages } from '@missa/app-core';
import { songChordDiagrams, type ChordDiagram, type Song } from '@missa/chords';
import { ScrollView, Text, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { fonts, useTheme } from '../theme/theme';

/** Escala dos desenhos na tela em relação às unidades do layout. */
const SCALE = 1.2;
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
      width={layout.width * SCALE}
      height={layout.height * SCALE}
    >
      {layout.frets.map((fret) => (
        <Line
          key={`fret-${fret.y}`}
          x1={fret.x1}
          x2={fret.x2}
          y1={fret.y}
          y2={fret.y}
          stroke={fret.nut ? colors.foreground : colors.mutedForeground}
          strokeWidth={fret.nut ? 3 : 0.75}
        />
      ))}
      {layout.strings.map((string) => (
        <Line
          key={`string-${string.x}`}
          x1={string.x}
          x2={string.x}
          y1={string.y1}
          y2={string.y2}
          stroke={colors.mutedForeground}
          strokeWidth={0.75}
        />
      ))}
      {layout.baseFretLabel && (
        <SvgText
          x={layout.baseFretLabel.x}
          y={layout.baseFretLabel.y}
          textAnchor="middle"
          alignmentBaseline="central"
          fontSize={8}
          fill={colors.mutedForeground}
        >
          {layout.baseFretLabel.text}
        </SvgText>
      )}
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
  const { colors, spacing, fontSize } = useTheme();
  const entries = songChordDiagrams(song);
  if (entries.length === 0) return null;
  return (
    <ScrollView
      horizontal
      // No Android a barra fica à vista: a faixa continua além da tela.
      persistentScrollbar
      accessibilityLabel={t.chordDiagrams.title}
      contentContainerStyle={{ gap: spacing[4] }}
    >
      {entries.map((entry) => (
        <View key={entry.name} style={{ alignItems: 'center', gap: spacing[1] }}>
          {/* O nome já está na descrição do desenho: o leitor de tela não o lê duas vezes. */}
          <Text
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={{ color: colors.chord, fontFamily: fonts.monoBold, fontSize: fontSize.md }}
          >
            {entry.name}
          </Text>
          <DiagramFigure diagram={entry.diagram} label={describeChordDiagram(entry, t)} />
        </View>
      ))}
    </ScrollView>
  );
}
