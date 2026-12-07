import { queryKeys } from '@missa/api-client';
import {
  formatDayAndMonth,
  localDateOf,
  monthGrid,
  monthLabel,
  shiftMonth,
  useApi,
  useApiMode,
  useClock,
  useMinistryEvents,
  type YearMonth,
} from '@missa/app-core';
import { liturgicalColorLabels, UNREVIEWED_CALENDAR_NOTE, type LiturgicalDay } from '@missa/domain';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { Badge } from '../../ui/badge';
import { Button } from '../../ui/button';
import { Screen } from '../../ui/screen';
import { ErrorState, LoadingState } from '../../ui/states';
import { Heading, Muted, Strong } from '../../ui/text';
import { EventList } from '../events/event-list';
import { MinistryScope, type MinistryScopeValue } from '../ministry/ministry-scope';
import { LiturgicalColorMark, LiturgicalDaySummary } from './liturgical-day';

const WEEK = 7;

const weeksOf = <Cell,>(cells: readonly Cell[]) =>
  Array.from({ length: cells.length / WEEK }, (_, week) =>
    cells.slice(week * WEEK, (week + 1) * WEEK),
  );

function DayCell({
  date,
  day,
  eventCount,
  selected,
  onSelect,
}: {
  date: string;
  day: LiturgicalDay | undefined;
  eventCount: number;
  selected: boolean;
  onSelect: () => void;
}) {
  const { colors, touchTarget } = useTheme();
  const label = [
    formatDayAndMonth(date),
    day && `${day.celebration}, cor ${liturgicalColorLabels[day.color].toLowerCase()}`,
    eventCount > 0 && `${eventCount} evento(s)`,
  ]
    .filter(Boolean)
    .join(', ');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onSelect}
      style={{
        flex: 1,
        minHeight: touchTarget + 12,
        alignItems: 'center',
        gap: 3,
        paddingTop: 4,
        borderWidth: selected ? 2 : 0,
        borderColor: colors.ring,
        borderRadius: 8,
      }}
    >
      <Strong>{Number(date.slice(-2))}</Strong>
      {day && <LiturgicalColorMark color={day.color} />}
      {eventCount > 0 && (
        <View style={{ width: 16, height: 3, borderRadius: 2, backgroundColor: colors.primary }} />
      )}
    </Pressable>
  );
}

export function CalendarScreen() {
  return (
    <MinistryScope title="Calendário litúrgico" back>
      {(scope) => <CalendarContent {...scope} />}
    </MinistryScope>
  );
}

function CalendarContent({ ministry, can }: MinistryScopeValue) {
  const api = useApi();
  const demo = useApiMode() === 'demo';
  const router = useRouter();
  const { spacing } = useTheme();
  const now = useClock()();
  const [month, setMonth] = useState<YearMonth>({
    year: now.getFullYear(),
    month: now.getMonth() + 1,
  });
  const [selected, setSelected] = useState<string | null>(null);
  const liturgy = useQuery({
    queryKey: queryKeys.liturgyMonth(month.year, month.month),
    queryFn: () => api.liturgy.month(month.year, month.month),
  });
  const events = useMinistryEvents(ministry.ministry.id);
  const eventsOn = (date: string) =>
    (events.data ?? []).filter((e) => localDateOf(e.startsAt, e.timezone) === date);
  const dayOn = (date: string) => liturgy.data?.find((d) => d.date === date);
  const move = (step: -1 | 1) => {
    setMonth((current) => shiftMonth(current, step));
    setSelected(null);
  };

  return (
    <Screen title="Calendário litúrgico" eyebrow={ministry.ministry.name} back>
      {demo ? (
        <Badge label="Calendário fictício" tone="mock" />
      ) : (
        <Muted>{UNREVIEWED_CALENDAR_NOTE}</Muted>
      )}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[3] }}>
        <Button
          label="Mês anterior"
          variant="outline"
          icon={ChevronLeft}
          iconOnly
          onPress={() => move(-1)}
        />
        <Heading style={{ flex: 1, textAlign: 'center' }}>{monthLabel(month)}</Heading>
        <Button
          label="Próximo mês"
          variant="outline"
          icon={ChevronRight}
          iconOnly
          onPress={() => move(1)}
        />
      </View>
      {liturgy.isError && (
        <ErrorState error={liturgy.error} onRetry={() => void liturgy.refetch()} />
      )}
      {liturgy.isPending && <LoadingState label="Carregando o calendário" />}
      <View>
        {weeksOf(monthGrid(month)).map((week, weekIndex) => (
          // `collapsable={false}`: sem a linha na hierarquia nativa, o leitor de tela embaralha os dias.
          <View
            key={weekIndex}
            testID="calendar-week"
            collapsable={false}
            style={{ flexDirection: 'row' }}
          >
            {week.map((date, index) =>
              date === null ? (
                <View key={`empty-${index}`} style={{ flex: 1 }} />
              ) : (
                <DayCell
                  key={date}
                  date={date}
                  day={dayOn(date)}
                  eventCount={eventsOn(date).length}
                  selected={selected === date}
                  onSelect={() => setSelected(date)}
                />
              ),
            )}
          </View>
        ))}
      </View>
      <Muted>Semanas começam no domingo. O traço indica dia com evento.</Muted>
      {selected && (
        <>
          <LiturgicalDaySummary day={dayOn(selected) ?? null} />
          {eventsOn(selected).length > 0 ? (
            <EventList events={eventsOn(selected)} />
          ) : (
            <Muted>Nenhum evento nesta data.</Muted>
          )}
          {can('manage_events') && (
            <Button
              label="Criar evento nesta data"
              onPress={() => router.push(`/events/new?date=${selected}`)}
            />
          )}
        </>
      )}
    </Screen>
  );
}
