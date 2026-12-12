import { type TunerAction, type TunerDescription, useMessages } from '@missa/app-core';
import { ArrowDown, ArrowUp, Check, type LucideIcon } from 'lucide-react-native';
import { Text, View } from 'react-native';
import { fonts, useTheme } from '../../theme/theme';
import { Badge } from '../../ui/badge';

/** O ponteiro mostra de −50 a +50 cents; além disso, fica na ponta e o número diz o resto. */
const SCALE_CENTS = 50;
/** Faixa do afinado: ±5 cents, num ponteiro de ±50 (ADR-033). */
const IN_TUNE_ZONE = { left: '45%', width: '10%' } as const;
const LINE_WIDTH = 2;
const NEEDLE_WIDTH = 6;

/** A forma reforça o texto da ação; a cor nunca fica sozinha (ADR-033). */
const ACTION_ICONS: Readonly<Record<TunerAction, LucideIcon>> = {
  raise: ArrowUp,
  lower: ArrowDown,
  'in-tune': Check,
};

/** Posição do ponteiro na escala: os 100 cents dela ocupam 100%, do −50 ao +50. */
function needlePosition(cents: number): `${number}%` {
  return `${SCALE_CENTS + Math.max(-SCALE_CENTS, Math.min(SCALE_CENTS, cents))}%`;
}

function Meter({ cents, action }: { cents: number | null; action: TunerAction | null }) {
  const { colors, spacing, radius, fontSize } = useTheme();
  const scale = { color: colors.mutedForeground, fontFamily: fonts.mono, fontSize: fontSize.xs };
  return (
    // O desvio e a ação já estão em texto; a escala é só para os olhos.
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: '100%', maxWidth: spacing[16] * 7, height: spacing[16] }}
    >
      <View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: spacing[5],
          height: spacing[2],
          borderRadius: radius.full,
          backgroundColor: colors.muted,
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: spacing[3],
          ...IN_TUNE_ZONE,
          height: spacing[6],
          borderWidth: LINE_WIDTH,
          borderColor: colors.success,
          borderRadius: radius.sm,
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: spacing[2],
          left: '50%',
          marginLeft: -LINE_WIDTH / 2,
          width: LINE_WIDTH,
          height: spacing[8],
          backgroundColor: colors.mutedForeground,
        }}
      />
      {cents !== null && (
        // Sem animação: o ponteiro só salta de leitura em leitura, o que respeita o movimento reduzido.
        <View
          testID="tuner-needle"
          style={{
            position: 'absolute',
            top: spacing[1],
            left: needlePosition(cents),
            marginLeft: -NEEDLE_WIDTH / 2,
            width: NEEDLE_WIDTH,
            height: spacing[10],
            borderRadius: radius.full,
            backgroundColor: action === 'in-tune' ? colors.success : colors.foreground,
          }}
        />
      )}
      <View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          flexDirection: 'row',
          justifyContent: 'space-between',
        }}
      >
        <Text style={scale}>{`−${SCALE_CENTS}`}</Text>
        <Text style={scale}>0</Text>
        <Text style={scale}>{`+${SCALE_CENTS}`}</Text>
      </View>
    </View>
  );
}

/**
 * A leitura do afinador: nota grande, desvio em cents, a ação em texto e forma, e o ponteiro.
 * `cents` é o desvio sem arredondar, para o ponteiro não saltar de um em um. O leitor de tela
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
  // A mesma altura com ou sem nota: a tela não pula quando o som chega ou some.
  const reading = {
    minHeight: spacing[16] * 4,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing[3],
  } as const;

  if (description.kind === 'waiting') {
    return (
      <View accessible accessibilityLabel={description.prompt} style={reading}>
        <Text
          style={{
            color: colors.mutedForeground,
            fontFamily: fonts.bold,
            fontSize: fontSize['2xl'],
            textAlign: 'center',
          }}
        >
          {description.prompt}
        </Text>
        <Meter cents={null} action={null} />
      </View>
    );
  }

  const Icon = ACTION_ICONS[description.action];
  const inTune = description.action === 'in-tune';
  const actionColor = inTune ? colors.success : colors.keyChangedForeground;
  const noteColor = description.sounding ? colors.foreground : colors.mutedForeground;
  const label = description.sounding
    ? description.announcement
    : `${description.announcement} ${t.tuner.noSound}`;

  return (
    <View accessible accessibilityLabel={label} style={reading}>
      <Text
        // A nota já é enorme: cresce com a fonte do sistema, mas sem sair da tela.
        maxFontSizeMultiplier={1.5}
        style={{ color: noteColor, fontFamily: fonts.monoBold, fontSize: fontSize['4xl'] * 2 }}
      >
        {description.note}
      </Text>
      <Text style={{ color: noteColor, fontFamily: fonts.monoBold, fontSize: fontSize.xl }}>
        {description.deviation}
      </Text>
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
      <Meter cents={cents} action={description.action} />
    </View>
  );
}
