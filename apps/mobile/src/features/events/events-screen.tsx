import { useEventsByPhase, useGuestEvents, useMinistryEvents, useMessages } from '@missa/app-core';
import { EVENT_TYPES, type EventType } from '@missa/domain';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, View, type ViewInstance } from 'react-native';
import { Button } from '../../ui/button';
import { Screen } from '../../ui/screen';
import { SelectField } from '../../ui/select-field';
import { EmptyState, ErrorState, LoadingState } from '../../ui/states';
import { Heading } from '../../ui/text';
import { GuestEvents } from '../event-guests/guest-events';
import { MinistryScope, type MinistryScopeValue } from '../ministry/ministry-scope';
import { EventList, InProgressEvents } from './event-list';

type TypeFilter = EventType | 'all';

export function EventsScreen() {
  const t = useMessages();
  return (
    <MinistryScope title={t.navigation.events}>
      {(scope) => <EventsContent {...scope} />}
    </MinistryScope>
  );
}

function EventsContent({ ministry, can }: MinistryScopeValue) {
  const t = useMessages();
  const FILTERS: ReadonlyArray<{ value: TypeFilter; label: string }> = [
    { value: 'all', label: t.events.allTypes },
    ...EVENT_TYPES.map((value) => ({ value, label: t.eventTypes[value] })),
  ];
  const router = useRouter();
  const events = useMinistryEvents(ministry.ministry.id);
  const guest = useGuestEvents();
  const [type, setType] = useState<TypeFilter>('all');
  const phases = useEventsByPhase(events.data);
  const matches = (event: { type: EventType }) => type === 'all' || event.type === type;
  const shownNow = phases.inProgress.filter(matches);
  const shown = phases.upcoming.filter(matches);
  const past = phases.past.filter(matches);
  const nothingAhead = events.isSuccess && shown.length === 0 && shownNow.length === 0;
  const filter = useRef<ViewInstance>(null);
  const [cleared, setCleared] = useState(0);
  // O botão some com o estado vazio: o leitor de tela volta ao filtro, e não ao começo da tela.
  useEffect(() => {
    if (cleared > 0 && filter.current)
      AccessibilityInfo.sendAccessibilityEvent(filter.current, 'focus');
  }, [cleared]);
  const clearFilter = () => {
    setType('all');
    setCleared((count) => count + 1);
  };

  return (
    <Screen title={t.navigation.events} eyebrow={ministry.ministry.name}>
      {can('manage_events') && (
        <Button label={t.events.new} onPress={() => router.push('/events/new')} />
      )}
      {/* Filtrar só serve com mais de um tipo; escolhido um, ele fica para poder voltar a Todos. */}
      {(type !== 'all' || new Set(events.data?.map((event) => event.type)).size > 1) && (
        <SelectField
          ref={filter}
          label={t.events.typeFilter}
          value={type}
          options={FILTERS}
          onChange={setType}
        />
      )}
      {events.isPending && <LoadingState />}
      {events.isError && <ErrorState error={events.error} onRetry={() => void events.refetch()} />}
      <InProgressEvents events={shownNow} shareable={can('manage_events')} />
      {nothingAhead && type === 'all' && (
        <EmptyState
          title={t.events.noneTitle}
          message={can('manage_events') ? t.events.noneMessage : t.home.waitForEvents}
        />
      )}
      {nothingAhead && type !== 'all' && (
        <EmptyState
          title={
            past.length > 0
              ? t.events.noneUpcomingOfType(t.eventTypes[type])
              : t.events.noneOfType(t.eventTypes[type])
          }
          message={t.events.noneOfTypeMessage}
          action={
            <View style={{ alignSelf: 'flex-start' }}>
              <Button label={t.events.clearFilter} variant="outline" onPress={clearFilter} />
            </View>
          }
        />
      )}
      {shownNow.length > 0 && shown.length > 0 && <Heading>{t.events.upcoming}</Heading>}
      <EventList events={shown} shareable={can('manage_events')} />
      <GuestEvents guest={guest} shows={matches} />
      {past.length > 0 && <Heading>{t.events.past}</Heading>}
      <EventList events={past} tone="past" />
    </Screen>
  );
}
