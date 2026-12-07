import {
  liturgicalColorLabels,
  seasonLabels,
  UNREVIEWED_CALENDAR_NOTE,
  type LiturgicalColorName,
  type LiturgicalDay,
} from '@missa/domain';
import { View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { Badge } from '../../ui/badge';
import { Muted, Strong } from '../../ui/text';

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

export function LiturgicalDaySummary({ day }: { day: LiturgicalDay | null }) {
  const { spacing } = useTheme();
  if (!day) {
    return <Muted>Sem dados litúrgicos para esta data.</Muted>;
  }
  return (
    <View style={{ gap: spacing[1] }}>
      <Strong>{day.celebration}</Strong>
      {day.source.isMock && <Badge label="Calendário fictício" tone="mock" />}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[2] }}>
        <LiturgicalColorMark color={day.color} />
        <Muted>
          {seasonLabels[day.season]} · Cor litúrgica:{' '}
          {liturgicalColorLabels[day.color].toLowerCase()}
        </Muted>
      </View>
      {day.notice && <Muted>{day.notice}</Muted>}
      {!day.source.isMock && !day.source.reviewed && <Muted>{UNREVIEWED_CALENDAR_NOTE}</Muted>}
    </View>
  );
}
