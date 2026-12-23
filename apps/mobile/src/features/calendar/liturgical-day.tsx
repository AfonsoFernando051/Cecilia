import { type LiturgicalColorName, type LiturgicalDay } from '@missa/domain';
import { View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { Badge } from '../../ui/badge';
import { Muted, Strong } from '../../ui/text';
import { useMessages } from '@missa/app-core';
import { UnreviewedCalendarNote } from './unreviewed-calendar-note';

export function LiturgicalColorMark({ color }: { color: LiturgicalColorName }) {
  const { colors } = useTheme();
  const marks: Record<LiturgicalColorName, string> = {
    purple: colors.liturgicalViolet,
    rose: colors.liturgicalRose,
    white: colors.liturgicalWhite,
    green: colors.liturgicalGreen,
    red: colors.liturgicalRed,
  };
  return (
    <View
      style={{
        width: 12,
        height: 12,
        borderRadius: 6,
        borderWidth: 1,
        borderColor: colors.input,
        backgroundColor: marks[color],
      }}
    />
  );
}

/**
 * `sourceNote` desligado onde a página já diz, no topo, que o calendário é calculado (Calendário).
 */
export function LiturgicalDaySummary({
  day,
  sourceNote = true,
}: {
  day: LiturgicalDay | null;
  sourceNote?: boolean;
}) {
  const t = useMessages();
  const { spacing } = useTheme();
  if (!day) {
    return <Muted>{t.liturgy.noData}</Muted>;
  }
  return (
    <View style={{ gap: spacing[1] }}>
      <Strong>{day.celebration}</Strong>
      {day.source.isMock && <Badge label={t.liturgy.mockCalendar} tone="mock" />}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[2] }}>
        <LiturgicalColorMark color={day.color} />
        <Muted>
          {t.liturgy.seasonAndColor(
            t.seasons[day.season],
            t.liturgicalColors[day.color].toLowerCase(),
          )}
        </Muted>
      </View>
      {day.notice && <Muted>{day.notice}</Muted>}
      {sourceNote && !day.source.isMock && !day.source.reviewed && <UnreviewedCalendarNote />}
    </View>
  );
}
