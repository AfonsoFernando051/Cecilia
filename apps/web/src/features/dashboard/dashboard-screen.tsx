'use client';

import {
  useEventsByPhase,
  useFeatures,
  useMessages,
  useMinistryEvents,
  useSession,
} from '@missa/app-core';
import { homeAgenda, type HomeAgenda, type MinistryEvent } from '@missa/domain';
import Link from 'next/link';
import { useId } from 'react';
import { EmptyState, ErrorState, LoadingState } from '../../components/states';
import { ButtonLink } from '../../components/ui/button';
import { MinistryScope, type MinistryContextValue } from '../ministries/ministry-scope';
import { AgendaList } from './agenda-list';
import { FeaturedEvent } from './featured-event';
import { HomeShortcuts } from './home-shortcuts';

const MAX_NEXT = 4;

export function DashboardScreen() {
  return <MinistryScope>{(scope) => <DashboardContent {...scope} />}</MinistryScope>;
}

function DashboardContent({ ministry, can }: MinistryContextValue) {
  const events = useMinistryEvents(ministry.ministry.id);
  const phases = useEventsByPhase(events.data);
  const agenda = homeAgenda(phases, MAX_NEXT);
  const canCreate = can('manage_events');
  const empty = events.isSuccess && agenda.featured === null;

  return (
    <>
      <HomeHeader
        role={ministry.ministry.kind === 'group' ? ministry.roleName : null}
        canCreate={canCreate}
        offersNewEvent={canCreate && !empty}
      />
      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_15rem]">
        <div className="grid min-w-0 content-start gap-8">
          {events.isPending && <LoadingState />}
          {events.isError && (
            <ErrorState error={events.error} onRetry={() => void events.refetch()} />
          )}
          {events.data && (
            <Agenda
              agenda={agenda}
              happeningNow={phases.inProgress.length > 0}
              canCreate={canCreate}
            />
          )}
        </div>
        <HomeShortcuts />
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
    <header className="flex flex-wrap items-center justify-between gap-3 pb-6">
      <div className="grid min-w-0 gap-0.5">
        <h1 className="wrap-anywhere">
          {user ? t.home.greeting(user.displayName.split(' ')[0] ?? '') : t.home.hello}
        </h1>
        {role && <p className="text-sm text-muted-foreground">{t.home.yourRole(role)}</p>}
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
  readonly canCreate: boolean;
}

function Agenda({ agenda, happeningNow, canCreate }: AgendaProps) {
  const t = useMessages();
  const ongoingId = useId();
  const nextId = useId();
  const { featured, ongoing, next } = agenda;
  if (!featured) return <NoEvents canCreate={canCreate} />;
  return (
    <>
      <FeaturedEvent key={featured.id} event={featured} happeningNow={happeningNow} />
      {ongoing.length > 0 && (
        <section className="grid gap-3">
          <h2 id={ongoingId}>{t.home.alsoInProgress}</h2>
          <AgendaList labelledBy={ongoingId} events={ongoing} />
        </section>
      )}
      <section className="grid gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id={nextId}>{t.home.agenda}</h2>
          <AllEventsLink />
        </div>
        {next.length > 0 ? (
          <AgendaList labelledBy={nextId} events={next} />
        ) : (
          <p className="text-muted-foreground">{t.home.noOtherEvents}</p>
        )}
      </section>
    </>
  );
}

function NoEvents({ canCreate }: { canCreate: boolean }) {
  const t = useMessages();
  return (
    <div className="grid gap-2">
      <EmptyState
        title={t.events.noneTitle}
        message={canCreate ? t.home.createNext : t.home.waitForEvents}
        action={
          canCreate ? <ButtonLink href="/events/new">{t.events.create}</ButtonLink> : undefined
        }
      />
      <AllEventsLink />
    </div>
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
