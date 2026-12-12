import {
  useActiveMinistry,
  useFeatures,
  useMinistryEvents,
  useSession,
  useEventsByPhase,
  useMessages,
} from '@missa/app-core';
import { useRouter } from 'expo-router';
import { AudioLines } from 'lucide-react-native';
import { Button } from '../../ui/button';
import { Screen } from '../../ui/screen';
import { SelectField } from '../../ui/select-field';
import { EmptyState, ErrorState, LoadingState } from '../../ui/states';
import { Heading, Muted } from '../../ui/text';
import { EventList, InProgressEvents } from '../events/event-list';
import { MinistryScope, type MinistryScopeValue } from '../ministry/ministry-scope';

const MAX_UPCOMING = 4;

export function HomeScreen() {
  const t = useMessages();
  return (
    <MinistryScope title={t.navigation.home}>{(scope) => <HomeContent {...scope} />}</MinistryScope>
  );
}

function HomeContent({ ministry, can }: MinistryScopeValue) {
  const t = useMessages();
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
    <Screen title={user ? t.home.greeting(user.displayName.split(' ')[0] ?? '') : t.home.hello}>
      <SelectField
        label={t.navigation.currentMinistry}
        value={ministry.ministry.id}
        options={ministries.map((m) => ({ value: m.ministry.id, label: m.ministry.name }))}
        onChange={select}
      />
      {ministry.ministry.kind === 'group' && <Muted>{t.home.yourRole(ministry.roleName)}</Muted>}
      {can('manage_events') && (
        <Button label={t.events.new} onPress={() => router.push('/events/new')} />
      )}
      <InProgressEvents events={phases.inProgress} />
      <Heading>{t.events.upcomingList}</Heading>
      {events.isPending && <LoadingState />}
      {events.isError && <ErrorState error={events.error} onRetry={() => void events.refetch()} />}
      {events.isSuccess && upcoming.length === 0 && <EmptyState title={t.events.noneTitle} />}
      <EventList events={upcoming} />
      {features.liturgy && (
        <Button
          label={t.calendar.title}
          variant="outline"
          onPress={() => router.push('/calendar')}
        />
      )}
      {features.downloads && (
        <Button
          label={t.navigation.downloads}
          variant="outline"
          onPress={() => router.push('/downloads')}
        />
      )}
      {/* O afinador não depende de área do servidor: fica para todos (BR27, ADR-033). */}
      <Button
        label={t.navigation.tuner}
        variant="outline"
        icon={AudioLines}
        onPress={() => router.push('/tuner')}
      />
    </Screen>
  );
}
