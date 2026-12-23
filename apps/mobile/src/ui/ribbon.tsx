import Svg, { Polygon } from 'react-native-svg';
import { useTheme } from '../theme/theme';

const SIZES = { card: { width: 22, height: 46 }, row: { width: 12, height: 24 } } as const;

interface RibbonProps {
  /** `card` no evento em destaque e `row` nas linhas. */
  readonly size: keyof typeof SIZES;
  /** Distância da borda direita do cartão. */
  readonly right: number;
}

/** A fita do marcador do missal, no evento em andamento. É desenho: o texto diz o estado. */
export function Ribbon({ size, right }: RibbonProps) {
  const { colors } = useTheme();
  const { width, height } = SIZES[size];
  return (
    <Svg
      testID="ribbon"
      width={width}
      height={height}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={{ position: 'absolute', top: size === 'card' ? -2 : 0, right }}
    >
      <Polygon
        points={`0,0 ${width},0 ${width},${height} ${width / 2},${height * 0.74} 0,${height}`}
        fill={colors.primary}
      />
    </Svg>
  );
}
