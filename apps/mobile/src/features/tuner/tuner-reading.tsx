import {
  DIAL_IN_TUNE_CENTS,
  dialAngle,
  dialPoint,
  dialTicks,
  type TunerAction,
  type TunerDescription,
  useMessages,
} from '@missa/app-core';
import { ArrowDown, ArrowUp, Check, type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import { fonts, useTheme } from '../../theme/theme';
import { Badge } from '../../ui/badge';

/** A forma reforça o texto da ação; a cor nunca fica sozinha (ADR-033). */
const ACTION_ICONS: Readonly<Record<TunerAction, LucideIcon>> = {
  raise: ArrowUp,
  lower: ArrowDown,
  'in-tune': Check,
};

/** O mostrador: arco de 180° com o centro embaixo, no sistema de coordenadas do SVG. */
export const DIAL_CENTER = { x: 160, y: 168 } as const;
export const DIAL_RADIUS = 140;
const VIEW = { width: 320, height: 200 } as const;
const TICKS = dialTicks();
const IN_TUNE_ANGLE = dialAngle(DIAL_IN_TUNE_CENTS);
const LINE_WIDTH = 2;

const onArc = (angle: number, radius = DIAL_RADIUS) => dialPoint(angle, radius, DIAL_CENTER);

function arcPath(from: number, to: number) {
  const start = onArc(from);
  const end = onArc(to);
  return `M ${start.x} ${start.y} A ${DIAL_RADIUS} ${DIAL_RADIUS} 0 0 1 ${end.x} ${end.y}`;
}

/**
 * O mostrador: o arco com a faixa do afinado no alto e um marcador que corre por ele. O desvio
 * e a ação já estão em texto; o mostrador é só para os olhos. Sem animação: o marcador só salta
 * de leitura em leitura, o que respeita o movimento reduzido.
 */
function Dial({
  cents,
  action,
  children,
}: {
  cents: number | null;
  action: TunerAction | null;
  children: ReactNode;
}) {
  const { colors, spacing } = useTheme();
  const inTune = action === 'in-tune';
  const marker = cents === null ? null : onArc(dialAngle(cents));
  const inner = cents === null ? null : onArc(dialAngle(cents), DIAL_RADIUS - 44);
  const innerStart = cents === null ? null : onArc(dialAngle(cents), DIAL_RADIUS - 18);
  const markerColor = inTune ? colors.success : colors.foreground;
  const sign = { fill: colors.mutedForeground, fontSize: 20, fontWeight: '700' } as const;
  return (
    <View testID="tuner-dial" style={{ width: '100%', maxWidth: spacing[16] * 6 }}>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Svg
          width="100%"
          viewBox={`0 0 ${VIEW.width} ${VIEW.height}`}
          style={{ aspectRatio: VIEW.width / VIEW.height }}
        >
          <Path
            d={arcPath(-90, 90)}
            stroke={colors.muted}
            strokeWidth={12}
            strokeLinecap="round"
            fill="none"
          />
          <Path
            d={arcPath(-IN_TUNE_ANGLE, IN_TUNE_ANGLE)}
            stroke={colors.success}
            strokeOpacity={inTune ? 1 : 0.55}
            strokeWidth={inTune ? 16 : 12}
            strokeLinecap="round"
            fill="none"
          />
          {TICKS.map((tick) => {
            const outer = onArc(tick.angle, DIAL_RADIUS - 16);
            const start = onArc(tick.angle, DIAL_RADIUS - (tick.major ? 34 : 26));
            return (
              <Line
                key={tick.cents}
                x1={start.x}
                y1={start.y}
                x2={outer.x}
                y2={outer.y}
                stroke={tick.inTune ? colors.success : colors.mutedForeground}
                strokeOpacity={tick.inTune || tick.major ? 1 : 0.55}
                strokeWidth={tick.major ? 2.5 : 1.5}
                strokeLinecap="round"
              />
            );
          })}
          <SvgText x={onArc(-90).x} y={DIAL_CENTER.y + 26} textAnchor="middle" {...sign}>
            ♭
          </SvgText>
          <SvgText x={onArc(90).x} y={DIAL_CENTER.y + 26} textAnchor="middle" {...sign}>
            ♯
          </SvgText>
          {marker && inner && innerStart && (
            <>
              <Line
                x1={innerStart.x}
                y1={innerStart.y}
                x2={inner.x}
                y2={inner.y}
                stroke={markerColor}
                strokeWidth={3}
                strokeLinecap="round"
              />
              {inTune && (
                <Circle
                  cx={marker.x}
                  cy={marker.y}
                  r={18}
                  fill={colors.success}
                  fillOpacity={0.25}
                />
              )}
              <Circle
                testID="tuner-needle"
                cx={marker.x}
                cy={marker.y}
                r={11}
                fill={markerColor}
                stroke={colors.card}
                strokeWidth={4}
              />
            </>
          )}
        </Svg>
      </View>
      <View
        style={{ position: 'absolute', left: 0, right: 0, bottom: '10%', alignItems: 'center' }}
      >
        {children}
      </View>
    </View>
  );
}

/**
 * A leitura do afinador: o mostrador com a nota e o desvio no meio, e a ação em texto e forma.
 * `cents` é o desvio sem arredondar, para o marcador não saltar de um em um. O leitor de tela
 * lê tudo de uma vez, por extenso ("Lá 2, 12 cents abaixo. Aperte a corda.").
 */
export function TunerReadingView({
  description,
  cents,
}: {
  readonly description: TunerDescription;
  readonly cents: number;
}) {
  const t = useMessages();
  const { colors, spacing, radius, fontSize, touchTarget } = useTheme();
  const reading = { alignItems: 'center', gap: spacing[3] } as const;
  // A linha da ação tem sempre a mesma altura: a tela não pula quando o som chega ou some.
  const actionRow = {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing[2],
    minHeight: touchTarget,
  } as const;

  if (description.kind === 'waiting') {
    return (
      <View accessible accessibilityLabel={description.prompt} style={reading}>
        <Dial cents={null} action={null}>
          <Text
            style={{
              paddingBottom: spacing[6],
              color: colors.mutedForeground,
              fontFamily: fonts.bold,
              fontSize: fontSize['2xl'],
              textAlign: 'center',
            }}
          >
            {description.prompt}
          </Text>
        </Dial>
        <View style={actionRow} />
      </View>
    );
  }

  const Icon = ACTION_ICONS[description.action];
  const inTune = description.action === 'in-tune';
  const actionColor = inTune ? colors.success : colors.keyChangedForeground;
  const noteColor = !description.sounding
    ? colors.mutedForeground
    : inTune
      ? colors.success
      : colors.foreground;
  const label = description.sounding
    ? description.announcement
    : `${description.announcement} ${t.tuner.noSound}`;

  return (
    <View accessible accessibilityLabel={label} style={reading}>
      <Dial cents={cents} action={description.action}>
        <Text
          // A nota já é enorme: cresce com a fonte do sistema, mas sem sair do mostrador.
          maxFontSizeMultiplier={1.3}
          style={{
            color: noteColor,
            fontFamily: fonts.monoBold,
            fontSize: fontSize['4xl'] * 1.9,
            lineHeight: fontSize['4xl'] * 2,
            letterSpacing: -2,
          }}
        >
          {description.note}
        </Text>
        <Text
          style={{
            color: colors.mutedForeground,
            fontFamily: fonts.monoBold,
            fontSize: fontSize.lg,
          }}
        >
          {description.deviation}
        </Text>
      </Dial>
      <View style={actionRow}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing[2],
            minHeight: touchTarget,
            paddingHorizontal: spacing[4],
            borderWidth: LINE_WIDTH,
            borderColor: inTune ? colors.success : colors.keyChanged,
            borderRadius: radius.full,
            backgroundColor: inTune ? colors.card : colors.keyChanged,
          }}
        >
          <Icon testID="tuner-action-icon" size={22} strokeWidth={2.25} color={actionColor} />
          <Text style={{ color: actionColor, fontFamily: fonts.bold, fontSize: fontSize.lg }}>
            {description.actionLabel}
          </Text>
        </View>
        {!description.sounding && <Badge label={t.tuner.noSound} />}
      </View>
    </View>
  );
}
