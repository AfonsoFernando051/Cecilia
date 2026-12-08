import { useEventsByPhase, useMinistryEvents, useMessages } from '@missa/app-core';
import { EVENT_TYPES, type EventType } from '@missa/domain';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Button } from '../../ui/button';
import { Screen } from '../../ui/screen';
import { SelectField } from '../../ui/select-field';
import { EmptyState, ErrorState, LoadingState } from '../../ui/states';
import { Heading } from '../../ui/text';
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
  const [type, setType] = useState<TypeFilter>('all');
  const phases = useEventsByPhase(events.data);
  const matches = (event: { type: EventType }) => type === 'all' || event.type === type;
  const shownNow = phases.inProgress.filter(matches);
  const shown = phases.upcoming.filter(matches);
  const past = phases.past.filter(matches);

  return (
    <Screen title={t.navigation.events} eyebrow={ministry.ministry.name}>
      {can('manage_events') && (
        <Button label={t.events.new} onPress={() => router.push('/events/new')} />
      )}
      <SelectField label={t.events.typeFilter} value={type} options={FILTERS} onChange={setType} />
      {events.isPending && <LoadingState />}
      {events.isError && <ErrorState error={events.error} onRetry={() => void events.refetch()} />}
      <InProgressEvents events={shownNow} />
      {events.isSuccess && shown.length === 0 && shownNow.length === 0 && (
        <EmptyState title={t.events.noneTitle} message={t.events.noneMessage} />
      )}
      {shownNow.length > 0 && shown.length > 0 && <Heading>{t.events.upcoming}</Heading>}
      <EventList events={shown} />
      {past.length > 0 && <Heading>{t.events.past}</Heading>}
      <EventList events={past} />
    </Screen>
  );
}
