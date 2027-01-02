import { queryKeys } from '@missa/api-client';
import {
  formatDayAndMonth,
  formatEventTime,
  monthGrid,
  monthLabel,
  projectedOccurrences,
  shiftMonth,
  useApi,
  useApiMode,
  useClock,
  useEventsByPhase,
  useEventsToPlay,
  useMinistryRecurrences,
  type ProjectedOccurrence,
  type YearMonth,
  useMessages,
} from '@missa/app-core';
import { eventCoversDate, type LiturgicalDay, type MinistryEvent } from '@missa/domain';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { Badge } from '../../ui/badge';
import { Button } from '../../ui/button';
import { Screen } from '../../ui/screen';
import { rowsOf } from '../../ui/rows-of';
import { ErrorState, LoadingState } from '../../ui/states';
import { Heading, Muted, Strong } from '../../ui/text';
import type { CalendarTone } from '../events/calendar-page';
import { EventList } from '../events/event-list';
import { MinistryScope, type MinistryScopeValue } from '../ministry/ministry-scope';
import { LiturgicalColorMark, LiturgicalDaySummary } from './liturgical-day';
import { UnreviewedCalendarNote } from './unreviewed-calendar-note';

const WEEK = 7;

function DayCell({
  date,
  day,
  eventCount,
  projectedCount,
  selected,
  today,
  onSelect,
}: {
  date: string;
  today: boolean;
  day: LiturgicalDay | undefined;
  eventCount: number;
  projectedCount: number;
  selected: boolean;
  onSelect: () => void;
}) {
  const t = useMessages();
  const { colors, touchTarget } = useTheme();
  const label = [
    formatDayAndMonth(date, t),
    day &&
      t.calendar.celebrationAndColor(day.celebration, t.liturgicalColors[day.color].toLowerCase()),
    eventCount > 0 && t.calendar.eventCount(eventCount),
    projectedCount > 0 && t.calendar.projectedCount(projectedCount),
    today && t.calendar.today,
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
      {/* Hoje: o número num círculo na cor da paleta. */}
      <View
        style={{
          minWidth: 26,
          height: 26,
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: 13,
          backgroundColor: today ? colors.primary : 'transparent',
        }}
      >
        <Strong style={today ? { color: colors.primaryForeground } : undefined}>
          {Number(date.slice(-2))}
        </Strong>
      </View>
      {day && <LiturgicalColorMark color={day.color} />}
      {eventCount > 0 && (
        <View style={{ width: 16, height: 3, borderRadius: 2, backgroundColor: colors.primary }} />
      )}
      {projectedCount > 0 && (
        <View
          style={{
            width: 16,
            height: 4,
            borderRadius: 2,
            borderWidth: 1,
            borderStyle: 'dashed',
            borderColor: colors.primary,
          }}
        />
      )}
    </Pressable>
  );
}

/** As datas da repetição além dos 90 dias: ainda não são eventos, nem têm tela (BR42). */
function ProjectedList({ occurrences }: { occurrences: readonly ProjectedOccurrence[] }) {
  const t = useMessages();
  const { colors, spacing, radius } = useTheme();
  return (
    <>
      <Strong accessibilityRole="header">{t.calendar.projectedOfDay}</Strong>
      {occurrences.map(({ recurrence, startsAt }) => {
        const time = formatEventTime(startsAt, recurrence.timezone, t);
        return (
          <View
            key={`${recurrence.id}-${startsAt}`}
            accessible
            accessibilityLabel={[
              recurrence.title,
              time,
              recurrence.location,
              t.events.recurrence.projected,
            ].join(', ')}
            style={{
              gap: spacing[1],
              padding: spacing[3],
              borderWidth: 1,
              borderStyle: 'dashed',
              borderColor: colors.border,
              borderRadius: radius.xl,
            }}
          >
            <Strong>{recurrence.title}</Strong>
            <Muted>{`${time} · ${recurrence.location}`}</Muted>
            <Badge label={t.events.recurrence.projected} />
          </View>
        );
      })}
      <Muted>{t.events.recurrence.projectedHint}</Muted>
    </>
  );
}

export function CalendarScreen() {
  const t = useMessages();
  return (
    <MinistryScope title={t.calendar.title} back>
      {(scope) => <CalendarContent {...scope} />}
    </MinistryScope>
  );
}

function CalendarContent({ ministry, can }: MinistryScopeValue) {
  const t = useMessages();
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
  // "Ir para hoje" só quando leva a outro lugar: outro mês, ou outro dia escolhido.
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const awayFromToday =
    month.year !== now.getFullYear() ||
    month.month !== now.getMonth() + 1 ||
    (selected !== null && selected !== today);
  const liturgy = useQuery({
    queryKey: queryKeys.liturgyMonth(month.year, month.month),
    queryFn: () => api.liturgy.month(month.year, month.month),
  });
  const { ministryEvents, events, hostOf } = useEventsToPlay(ministry.ministry.id);
  const phases = useEventsByPhase(events);
  const toneOf = (event: MinistryEvent): CalendarTone =>
    phases.inProgress.includes(event) ? 'now' : phases.past.includes(event) ? 'past' : 'next';
  const recurrences = useMinistryRecurrences(ministry.ministry.id);
  const eventsOn = (date: string) => events.filter((e) => eventCoversDate(e, date));
  const cells = monthGrid(month);
  const days = cells.filter((cell) => cell !== null);
  const projected = projectedOccurrences(
    recurrences.data ?? [],
    ministryEvents,
    { from: days[0] ?? '', to: days.at(-1) ?? '' },
    now,
  );
  const projectedOn = (date: string) => projected.filter((occurrence) => occurrence.date === date);
  const noteOf = (event: MinistryEvent) => {
    const host = hostOf(event.id);
    return host && t.eventInvite.hostedBy(host.name);
  };
  const dayOn = (date: string) => liturgy.data?.find((d) => d.date === date);
  const move = (step: -1 | 1) => {
    setMonth((current) => shiftMonth(current, step));
    setSelected(null);
  };

  return (
    <Screen title={t.calendar.title} eyebrow={ministry.ministry.name} back>
      {demo ? <Badge label={t.liturgy.mockCalendar} tone="mock" /> : <UnreviewedCalendarNote />}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[3] }}>
        <Button
          label={t.pickers.previousMonth}
          variant="outline"
          icon={ChevronLeft}
          iconOnly
          onPress={() => move(-1)}
        />
        <Heading style={{ flex: 1, textAlign: 'center' }}>{monthLabel(month, t)}</Heading>
        <Button
          label={t.pickers.nextMonth}
          variant="outline"
          icon={ChevronRight}
          iconOnly
          onPress={() => move(1)}
        />
      </View>
      {awayFromToday && (
        <View style={{ alignSelf: 'center' }}>
          <Button
            label={t.calendar.goToToday}
            variant="ghost"
            onPress={() => {
              setMonth({ year: now.getFullYear(), month: now.getMonth() + 1 });
              setSelected(today);
            }}
          />
        </View>
      )}
      {liturgy.isError && (
        <ErrorState error={liturgy.error} onRetry={() => void liturgy.refetch()} />
      )}
      {liturgy.isPending && <LoadingState label={t.calendar.loading} />}
      <View>
        {rowsOf(cells, WEEK).map((week, weekIndex) => (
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
                  projectedCount={projectedOn(date).length}
                  selected={selected === date}
                  today={today === date}
                  onSelect={() => setSelected(date)}
                />
              ),
            )}
          </View>
        ))}
      </View>
      <Muted>{t.calendar.weeksLegend}</Muted>
      {selected && (
        <>
          <LiturgicalDaySummary day={dayOn(selected) ?? null} sourceNote={false} />
          {eventsOn(selected).length > 0 ? (
            <EventList events={eventsOn(selected)} tone={toneOf} noteOf={noteOf} />
          ) : (
            <Muted>{t.calendar.noEvents}</Muted>
          )}
          {projectedOn(selected).length > 0 && (
            <ProjectedList occurrences={projectedOn(selected)} />
          )}
          {can('manage_events') && (
            <Button
              label={t.calendar.createHere}
              onPress={() => router.push(`/events/new?date=${selected}`)}
            />
          )}
        </>
      )}
    </Screen>
  );
}
