import {
  useActiveMinistry,
  useClock,
  useEventDateParts,
  useEventsByPhase,
  useFeatures,
  useGuestEvents,
  useMessages,
  useMinistryEvents,
  useRosterInvitations,
  useSession,
  useSetlistPublication,
} from '@missa/app-core';
import { homeAgenda, type HomeAgenda, type MinistryEvent } from '@missa/domain';
import { useRouter } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { useRef } from 'react';
import { Pressable, View, type ScrollViewInstance } from 'react-native';
import { CopilotProvider, CopilotStep, walkthroughable } from 'react-native-copilot';
import { useTheme } from '../../theme/theme';
import { Button } from '../../ui/button';
import { Screen } from '../../ui/screen';
import { SelectField } from '../../ui/select-field';
import { ErrorState, LoadingState } from '../../ui/states';
import { Body, Heading, Muted, Strong } from '../../ui/text';
import { CalendarPage } from '../events/calendar-page';
import { GuestEvents } from '../event-guests/guest-events';
import { EventList } from '../events/event-list';
import { MinistryScope, type MinistryScopeValue } from '../ministry/ministry-scope';
import { RosterInvitations } from '../rosters/roster-invitations';
import { FeaturedEvent } from './featured-event';
import { homeTourStep } from './home-tour-steps';
import { HomeTourTooltip } from './home-tour-tooltip';
import { useHomeTour } from './use-home-tour';
import { useFollowOnboardingChoice } from '../onboarding/use-follow-onboarding-choice';
import { HomeShortcuts } from './home-shortcuts';
import { VocalSuggestion } from '../vocal/vocal-suggestion';

const MAX_NEXT = 4;
const TourView = walkthroughable(View);
const TourPressable = walkthroughable(Pressable);
const HiddenStepNumber = () => null;

export function HomeScreen() {
  const t = useMessages();
  const { colors } = useTheme();
  return (
    <CopilotProvider
      overlay="svg"
      tooltipComponent={HomeTourTooltip}
      stepNumberComponent={HiddenStepNumber}
      tooltipStyle={{ backgroundColor: colors.card }}
      arrowColor={colors.card}
    >
      <MinistryScope title={t.navigation.home}>
        {(scope) => <HomeContent {...scope} />}
      </MinistryScope>
    </CopilotProvider>
  );
}

function HomeContent({ ministry, can }: MinistryScopeValue) {
  const t = useMessages();
  const router = useRouter();
  const { user } = useSession();
  const { ministries, select } = useActiveMinistry();
  const features = useFeatures();
  const { spacing } = useTheme();
  const events = useMinistryEvents(ministry.ministry.id);
  const phases = useEventsByPhase(events.data);
  const agenda = homeAgenda(phases, MAX_NEXT);
  const publication = useSetlistPublication(agenda.featured);
  const scroll = useRef<ScrollViewInstance>(null);
  const tour = useHomeTour(scroll, user?.id ?? null);
  useFollowOnboardingChoice();
  const invitations = useRosterInvitations();
  const guest = useGuestEvents();
  const canCreate = can('manage_events');
  const empty = events.isSuccess && agenda.featured === null;
  // Os atalhos ficam abaixo da agenda. À vista antes dela, desceriam sob o dedo de quem os toca,
  // que abriria outro atalho (DEM-122). Uma leitura que falha não os prende.
  const agendaLoading =
    events.isLoading || publication.loading || invitations.isLoading || guest.isLoading;

  return (
    <Screen
      scrollRef={scroll}
      title={user ? t.home.greeting(user.displayName.split(' ')[0] ?? '') : t.home.hello}
    >
      {ministry.ministry.kind === 'group' && <Muted>{t.home.yourRole(ministry.roleName)}</Muted>}
      <CopilotStep {...homeTourStep('space', t)}>
        <TourView collapsable={false} onLayout={tour.layoutSpace}>
          <SelectField
            label={t.navigation.currentMinistry}
            value={ministry.ministry.id}
            options={ministries.map((m) => ({ value: m.ministry.id, label: m.ministry.name }))}
            onChange={select}
          />
        </TourView>
      </CopilotStep>
      {canCreate && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] }}>
          {/* Sem eventos, criar é a ação do estado vazio, e não se repete aqui. */}
          {!empty && (
            <Button
              label={t.events.new}
              variant="outline"
              onPress={() => router.push('/events/new')}
            />
          )}
          {features.catalog && (
            <Button
              label={t.library.contribute}
              variant="ghost"
              onPress={() => router.push('/songs/new')}
            />
          )}
        </View>
      )}
      <RosterInvitations waiting={invitations.waiting} />
      {(events.isPending || invitations.isLoading) && <LoadingState />}
      {events.isError && <ErrorState error={events.error} onRetry={() => void events.refetch()} />}
      {events.data && <VocalSuggestion events={events.data} />}
      {/* Com as respostas pendentes já no lugar, para a agenda não descer sob o dedo. */}
      {events.data && !invitations.isLoading && (
        <Agenda
          agenda={agenda}
          happeningNow={phases.inProgress.length > 0}
          published={publication.published}
          canCreate={canCreate}
        />
      )}
      <GuestEvents guest={guest} shows={(_event, phase) => phase !== 'past'} />
      {!agendaLoading && (
        <>
          <HomeShortcuts onReady={tour.layoutShortcuts} />
          <CopilotStep {...homeTourStep('sections', t)}>
            <TourView collapsable={false}>
              <Button label={t.homeTour.replay} variant="ghost" onPress={tour.replay} />
            </TourView>
          </CopilotStep>
          <Button
            label={t.manual.openFull}
            variant="ghost"
            onPress={() => router.push('/manual')}
          />
        </>
      )}
    </Screen>
  );
}

interface AgendaProps {
  readonly agenda: HomeAgenda<MinistryEvent>;
  readonly happeningNow: boolean;
  readonly published: boolean;
  readonly canCreate: boolean;
}

function Agenda({ agenda, happeningNow, published, canCreate }: AgendaProps) {
  const t = useMessages();
  const { spacing } = useTheme();
  const { featured, ongoing, next } = agenda;
  if (!featured) return <NoEvents canCreate={canCreate} />;
  return (
    <>
      <FeaturedEvent
        key={featured.id}
        event={featured}
        happeningNow={happeningNow}
        published={published}
        shareable={canCreate}
      />
      {ongoing.length > 0 && (
        <View testID="home-ongoing" style={{ gap: spacing[3] }}>
          <Heading>{t.home.alsoInProgress}</Heading>
          <EventList events={ongoing} tone="now" shareable={canCreate} />
        </View>
      )}
      <View testID="home-agenda" style={{ gap: spacing[3] }}>
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            columnGap: spacing[2],
          }}
        >
          <Heading>{t.home.agenda}</Heading>
          <AllEventsLink />
        </View>
        {next.length > 0 ? (
          <EventList events={next} shareable={canCreate} />
        ) : (
          <Muted>{t.home.noOtherEvents}</Muted>
        )}
      </View>
    </>
  );
}

/** Uma folhinha em branco, deste mês: sem evento, criar é a ação principal de quem pode. */
function NoEvents({ canCreate }: { canCreate: boolean }) {
  const t = useMessages();
  const router = useRouter();
  const clock = useClock();
  const dateParts = useEventDateParts();
  const { colors, spacing, radius } = useTheme();
  const today = dateParts(clock().toISOString(), Intl.DateTimeFormat().resolvedOptions().timeZone);
  return (
    <View
      style={{
        gap: spacing[4],
        padding: spacing[5],
        borderWidth: 1,
        borderStyle: 'dashed',
        borderColor: colors.input,
        borderRadius: radius.xxl,
        backgroundColor: colors.card,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing[4] }}>
        <CalendarPage date={{ ...today, day: '—', weekday: '' }} size="card" blank />
        <View style={{ flex: 1, gap: spacing[2], paddingTop: spacing[2] }}>
          <Heading>{t.events.noneTitle}</Heading>
          <Body style={{ color: colors.mutedForeground }}>
            {canCreate ? t.home.createNext : t.home.waitForEvents}
          </Body>
        </View>
      </View>
      {canCreate && (
        <Button label={t.events.create} icon={Plus} onPress={() => router.push('/events/new')} />
      )}
      <AllEventsLink />
    </View>
  );
}

function AllEventsLink() {
  const t = useMessages();
  const router = useRouter();
  const { colors, touchTarget } = useTheme();
  return (
    <CopilotStep {...homeTourStep('events', t)}>
      <TourPressable
        collapsable={false}
        accessibilityRole="link"
        onPress={() => router.push('/events')}
        style={{ minHeight: touchTarget, justifyContent: 'center', alignSelf: 'flex-start' }}
      >
        <Strong style={{ color: colors.primary, fontSize: 14 }}>{t.home.allEvents}</Strong>
      </TourPressable>
    </CopilotStep>
  );
}
