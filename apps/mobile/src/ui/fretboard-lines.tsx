import type { FretboardGrid } from '@missa/app-core';
import { Line, Text as SvgText } from 'react-native-svg';
import { useTheme } from '../theme/theme';

/** Escala dos desenhos na tela em relação às unidades do layout. */
export const DIAGRAM_SCALE = 1.2;

/** Cordas, casas e o número da casa inicial: o fundo dos desenhos do violão e do baixo. */
export function FretboardLines({
  grid,
}: {
  grid: Pick<FretboardGrid, 'strings' | 'frets' | 'baseFretLabel'>;
}) {
  const { colors } = useTheme();
  return (
    <>
      {grid.frets.map((fret) => (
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
      {grid.strings.map((string) => (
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
      {grid.baseFretLabel && (
        <SvgText
          x={grid.baseFretLabel.x}
          y={grid.baseFretLabel.y}
          textAnchor="middle"
          alignmentBaseline="central"
          fontSize={8}
          fill={colors.mutedForeground}
        >
          {grid.baseFretLabel.text}
        </SvgText>
      )}
    </>
  );
}
