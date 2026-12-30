import type { EventDateParts } from '@missa/app-core';
import type { NativeTheme } from '@missa/design-tokens';
import { Text, View } from 'react-native';
import { fonts, useTheme } from '../../theme/theme';

/** Agora (faixa da paleta), por vir (faixa clara) ou passado e cancelado (apagado). */
export type CalendarTone = 'now' | 'next' | 'past';

interface CalendarPageProps {
  readonly date: EventDateParts;
  /** `card` no evento em destaque e `row` nas listas. */
  readonly size: 'card' | 'row';
  readonly tone?: CalendarTone;
  /** A página em branco do estado vazio. */
  readonly blank?: boolean;
}

const band = ({ colors }: NativeTheme, tone: CalendarTone) =>
  ({
    now: { backgroundColor: colors.primary, color: colors.primaryForeground },
    next: { backgroundColor: colors.secondary, color: colors.secondaryForeground },
    past: { backgroundColor: colors.muted, color: colors.mutedForeground },
  })[tone];

/**
 * A folhinha da paróquia: o mês na faixa, o dia grande e o dia da semana. É desenho; quem a usa
 * escreve a data por extenso para o leitor de tela.
 */
export function CalendarPage({ date, size, tone = 'next', blank = false }: CalendarPageProps) {
  const theme = useTheme();
  const { colors } = theme;
  const card = size === 'card';
  const period = date.day.includes('–');
  // "DEZ–JAN" só cabe na faixa sem o espaçamento entre as letras.
  const twoMonths = date.month.includes('–');
  const { backgroundColor, color } = band(theme, blank ? 'past' : card ? 'now' : tone);
  const faded = blank || (!card && tone === 'past');
  const daySize = card ? (period ? 22 : 36) : period ? 14 : 20;
  return (
    <View
      testID="calendar-page"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: card ? 76 : 48, paddingTop: card ? 6 : 0 }}
    >
      <View
        style={{
          overflow: 'hidden',
          alignItems: 'stretch',
          borderWidth: 1,
          borderStyle: blank ? 'dashed' : 'solid',
          borderColor: blank ? colors.input : colors.border,
          borderRadius: card ? 12 : 10,
          backgroundColor: colors.card,
        }}
      >
        <Text
          style={{
            backgroundColor,
            color,
            paddingVertical: card ? 6 : 3,
            textAlign: 'center',
            textTransform: 'uppercase',
            fontFamily: fonts.bold,
            fontSize: card ? 12 : twoMonths ? 9 : 10,
            letterSpacing: twoMonths ? 0 : card ? 1.9 : 1.4,
          }}
        >
          {date.month}
        </Text>
        <Text
          // "19–21" fica numa linha só, também com a fonte do aparelho aumentada.
          numberOfLines={1}
          adjustsFontSizeToFit
          style={{
            paddingTop: card ? 10 : 5,
            textAlign: 'center',
            fontFamily: fonts.bold,
            fontSize: daySize,
            lineHeight: Math.round(daySize * (card ? 1.05 : 1.1)),
            fontVariant: ['tabular-nums'],
            color: faded ? colors.mutedForeground : colors.foreground,
          }}
        >
          {date.day}
        </Text>
        <Text
          style={{
            minHeight: card ? 28 : 0,
            paddingTop: card ? 4 : 1,
            paddingBottom: card ? 10 : 5,
            textAlign: 'center',
            fontFamily: fonts.bold,
            fontSize: card ? 12 : 10,
            color: colors.mutedForeground,
          }}
        >
          {date.weekday}
          {date.year && (card ? ` ${date.year}` : `\n${date.year}`)}
        </Text>
      </View>
      {card && <Rings />}
    </View>
  );
}

/** As argolas de pendurar a folhinha grande na parede. */
function Rings() {
  const { colors } = useTheme();
  const ring = {
    position: 'absolute',
    top: 0,
    width: 6,
    height: 13,
    borderRadius: 3,
    backgroundColor: colors.foreground,
  } as const;
  return (
    <>
      <View style={{ ...ring, left: 18 }} />
      <View style={{ ...ring, right: 18 }} />
    </>
  );
}
