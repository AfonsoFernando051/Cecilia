import {
  useActiveMinistry,
  useFeatures,
  useMinistryEvents,
  useSession,
  useEventsByPhase,
} from '@missa/app-core';
import { useRouter } from 'expo-router';
import { Button } from '../../ui/button';
import { Screen } from '../../ui/screen';
import { SelectField } from '../../ui/select-field';
import { EmptyState, ErrorState, LoadingState } from '../../ui/states';
import { Heading, Muted } from '../../ui/text';
import { EventList, InProgressEvents } from '../events/event-list';
import { MinistryScope, type MinistryScopeValue } from '../ministry/ministry-scope';

const MAX_UPCOMING = 4;

export function HomeScreen() {
  return <MinistryScope title="Início">{(scope) => <HomeContent {...scope} />}</MinistryScope>;
}

function HomeContent({ ministry, can }: MinistryScopeValue) {
  const router = useRouter();
  const { user } = useSession();
  const { ministries, select } = useActiveMinistry();
  const features = useFeatures();
  const events = useMinistryEvents(ministry.ministry.id);
  const phases = useEventsByPhase(events.data);
  const upcoming = phases.upcoming
    .filter((event) => event.status === 'scheduled')
    .slice(0, MAX_UPCOMING);

  return (
    <Screen title={user ? `Olá, ${user.displayName.split(' ')[0]}` : 'Olá'}>
      <SelectField
        label="Ministério em uso"
        value={ministry.ministry.id}
        options={ministries.map((m) => ({ value: m.ministry.id, label: m.ministry.name }))}
        onChange={select}
      />
      <Muted>Seu papel: {ministry.roleName}</Muted>
      {can('manage_events') && (
        <Button label="Novo evento" onPress={() => router.push('/events/new')} />
      )}
      <InProgressEvents events={phases.inProgress} />
      <Heading>Próximos eventos</Heading>
      {events.isPending && <LoadingState />}
      {events.isError && <ErrorState error={events.error} onRetry={() => void events.refetch()} />}
      {events.isSuccess && upcoming.length === 0 && <EmptyState title="Nenhum evento agendado" />}
      <EventList events={upcoming} />
      {features.liturgy && (
        <Button
          label="Calendário litúrgico"
          variant="outline"
          onPress={() => router.push('/calendar')}
        />
      )}
      {features.downloads && (
        <Button label="Downloads" variant="outline" onPress={() => router.push('/downloads')} />
      )}
    </Screen>
  );
}
