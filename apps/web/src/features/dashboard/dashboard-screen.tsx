'use client';

import {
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
import { Plus } from 'lucide-react';
import Link from 'next/link';
import { useId } from 'react';
import { ErrorState, LoadingState } from '../../components/states';
import { ButtonLink } from '../../components/ui/button';
import { cn } from '../../lib/utils';
import { CalendarPage } from '../events/calendar-page';
import { GuestEvents } from '../event-guests/guest-events';
import { EventList } from '../events/event-row';
import { MinistryScope, type MinistryContextValue } from '../ministries/ministry-scope';
import { RosterInvitations } from '../rosters/roster-invitations';
import { FeaturedEvent } from './featured-event';
import { HomeTour } from './home-tour';
import { HomeShortcuts } from './home-shortcuts';
import { WarmupSuggestion } from '../warmup/warmup-suggestion';

const MAX_NEXT = 4;

export function DashboardScreen() {
  return <MinistryScope>{(scope) => <DashboardContent {...scope} />}</MinistryScope>;
}

function DashboardContent({ ministry, can }: MinistryContextValue) {
  const t = useMessages();
  const events = useMinistryEvents(ministry.ministry.id);
  const phases = useEventsByPhase(events.data);
  const agenda = homeAgenda(phases, MAX_NEXT);
  const publication = useSetlistPublication(agenda.featured);
  const invitations = useRosterInvitations();
  const guest = useGuestEvents();
  const canCreate = can('manage_events');
  const empty = events.isSuccess && agenda.featured === null;
  // Em telas estreitas os atalhos ficam abaixo da agenda. À vista antes dela, desceriam sob o dedo
  // de quem os toca, que abriria outro atalho (DEM-122). Uma leitura que falha não os prende.
  const agendaLoading =
    events.isLoading || publication.loading || invitations.isLoading || guest.isLoading;

  return (
    <>
      <HomeHeader
        role={ministry.ministry.kind === 'group' ? ministry.roleName : null}
        canCreate={canCreate}
        offersNewEvent={canCreate && !empty}
      />
      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_15rem]">
        <div className="grid min-w-0 content-start gap-8">
          <RosterInvitations waiting={invitations.waiting} />
          {(events.isPending || invitations.isLoading) && <LoadingState />}
          {events.isError && (
            <ErrorState error={events.error} onRetry={() => void events.refetch()} />
          )}
          {events.data && <WarmupSuggestion events={events.data} />}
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
        </div>
        <div className={cn('grid content-start gap-3', agendaLoading && 'max-xl:invisible')}>
          <HomeShortcuts />
          <div className="flex flex-wrap gap-1">
            <HomeTour canCreate={canCreate} />
            <ButtonLink href="/manual" size="sm" variant="ghost">
              {t.manual.openFull}
            </ButtonLink>
          </div>
        </div>
      </div>
    </>
  );
}

interface HomeHeaderProps {
  readonly role: string | null;
  readonly canCreate: boolean;
  /** Sem eventos, criar é a ação do estado vazio, e não se repete aqui. */
  readonly offersNewEvent: boolean;
}

/** O ministério não se repete aqui: o seletor do app já o mostra. */
function HomeHeader({ role, canCreate, offersNewEvent }: HomeHeaderProps) {
  const t = useMessages();
  const { user } = useSession();
  const features = useFeatures();
  return (
    <header className="flex flex-wrap items-start justify-between gap-3 pb-6">
      <div className="grid min-w-0 gap-1.5">
        <h1 className="text-3xl font-extrabold tracking-tight wrap-anywhere md:text-4xl">
          {user ? t.home.greeting(user.displayName.split(' ')[0] ?? '') : t.home.hello}
        </h1>
        {role && <p className="text-sm text-muted-foreground">{t.home.yourRole(role)}</p>}
        <div aria-hidden className="staff mt-2" />
      </div>
      {canCreate && (
        <div className="flex flex-wrap gap-2">
          {features.catalog && (
            <ButtonLink href="/songs/new" variant="ghost" size="sm" className="-ms-3.5 sm:ms-0">
              {t.library.contribute}
            </ButtonLink>
          )}
          {offersNewEvent && (
            <ButtonLink href="/events/new" variant="outline" size="sm">
              {t.events.new}
            </ButtonLink>
          )}
        </div>
      )}
    </header>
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
        <section className="grid gap-3">
          <h2>{t.home.alsoInProgress}</h2>
          <EventList
            label={t.home.alsoInProgress}
            events={ongoing}
            tone="now"
            shareable={canCreate}
          />
        </section>
      )}
      <section className="grid gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2>{t.home.agenda}</h2>
          <AllEventsLink />
        </div>
        {next.length > 0 ? (
          <EventList label={t.home.agenda} events={next} tone="next" shareable={canCreate} />
        ) : (
          <p className="text-muted-foreground">{t.home.noOtherEvents}</p>
        )}
      </section>
    </>
  );
}

/** Uma folhinha em branco, deste mês: sem evento, criar é a ação principal de quem pode. */
function NoEvents({ canCreate }: { canCreate: boolean }) {
  const t = useMessages();
  const clock = useClock();
  const dateParts = useEventDateParts();
  const headingId = useId();
  const today = dateParts(clock().toISOString(), Intl.DateTimeFormat().resolvedOptions().timeZone);
  return (
    <section
      aria-labelledby={headingId}
      className="grid gap-4 rounded-2xl border border-dashed border-input bg-card p-5"
    >
      <div className="flex items-start gap-4">
        <CalendarPage date={{ ...today, day: '—', weekday: '' }} size="card" blank />
        <div className="grid min-w-0 gap-1.5 pt-1.5">
          <h2 id={headingId} className="text-xl">
            {t.events.noneTitle}
          </h2>
          <p className="text-muted-foreground">
            {canCreate ? t.home.createNext : t.home.waitForEvents}
          </p>
        </div>
      </div>
      {canCreate && (
        <ButtonLink href="/events/new" className="sm:justify-self-start">
          <Plus aria-hidden />
          {t.events.create}
        </ButtonLink>
      )}
      <AllEventsLink />
    </section>
  );
}

function AllEventsLink() {
  const t = useMessages();
  return (
    <Link
      href="/events"
      className="inline-flex min-h-11 items-center justify-self-start text-sm font-semibold text-primary lg:min-h-9"
    >
      {t.home.allEvents}
    </Link>
  );
}
