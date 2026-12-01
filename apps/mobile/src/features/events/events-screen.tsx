import { useMinistryEvents, useUpcomingEvents } from '@missa/app-core';
import { eventTypeLabels, type EventType } from '@missa/domain';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Button } from '../../ui/button';
import { Screen } from '../../ui/screen';
import { SelectField } from '../../ui/select-field';
import { EmptyState, ErrorState, LoadingState } from '../../ui/states';
import { Heading } from '../../ui/text';
import { MinistryScope, type MinistryScopeValue } from '../ministry/ministry-scope';
import { EventList } from './event-list';

type TypeFilter = EventType | 'all';

const FILTERS: ReadonlyArray<{ value: TypeFilter; label: string }> = [
  { value: 'all', label: 'Todos' },
  { value: 'mass', label: eventTypeLabels.mass },
  { value: 'rehearsal', label: eventTypeLabels.rehearsal },
];

export function EventsScreen() {
  return <MinistryScope title="Eventos">{(scope) => <EventsContent {...scope} />}</MinistryScope>;
}

function EventsContent({ ministry, can }: MinistryScopeValue) {
  const router = useRouter();
  const events = useMinistryEvents(ministry.ministry.id);
  const [type, setType] = useState<TypeFilter>('all');
  const upcoming = useUpcomingEvents(events.data);
  const matches = (event: { type: EventType }) => type === 'all' || event.type === type;
  const shown = upcoming.filter(matches);
  const past = (events.data ?? []).filter((e) => !upcoming.includes(e) && matches(e));

  return (
    <Screen title="Eventos" eyebrow={ministry.ministry.name}>
      {can('manage_events') && (
        <Button label="Novo evento" onPress={() => router.push('/events/new')} />
      )}
      <SelectField label="Tipo" value={type} options={FILTERS} onChange={setType} />
      {events.isPending && <LoadingState />}
      {events.isError && <ErrorState error={events.error} onRetry={() => void events.refetch()} />}
      {events.isSuccess && shown.length === 0 && (
        <EmptyState title="Nenhum evento agendado" message="Ajuste o filtro ou crie um evento." />
      )}
      <EventList events={shown} />
      {past.length > 0 && <Heading>Anteriores</Heading>}
      <EventList events={past} />
    </Screen>
  );
}
