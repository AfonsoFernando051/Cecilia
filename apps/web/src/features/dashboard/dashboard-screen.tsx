'use client';

import { EmptyState, ErrorState, LoadingState } from '../../components/states';
import { PageHeader } from '../../components/page-header';
import { ButtonLink } from '../../components/ui/button';
import { EventList, InProgressEvents } from '../events/event-row';
import { tunerEnabled } from '../tuner/tuner-enabled';
import {
  useEventsByPhase,
  useFeatures,
  useMinistryEvents,
  useSession,
  useMessages,
} from '@missa/app-core';
import { MinistryScope, type MinistryContextValue } from '../ministries/ministry-scope';

const MAX_UPCOMING = 4;

export function DashboardScreen() {
  return <MinistryScope>{(scope) => <DashboardContent {...scope} />}</MinistryScope>;
}

function DashboardContent({ ministry, can }: MinistryContextValue) {
  const t = useMessages();
  const { user } = useSession();
  const events = useMinistryEvents(ministry.ministry.id);
  const phases = useEventsByPhase(events.data);
  const upcoming = phases.upcoming
    .filter((event) => event.status === 'scheduled')
    .slice(0, MAX_UPCOMING);
  const canCreate = can('manage_events');
  const features = useFeatures();
  const shortcuts = [
    { href: '/calendar', label: t.calendar.title, available: features.liturgy },
    { href: '/songs', label: t.home.searchSongs, available: features.catalog },
    { href: '/downloads', label: t.navigation.downloads, available: features.downloads },
    { href: '/tuner', label: t.navigation.tuner, available: tunerEnabled() },
  ].filter((shortcut) => shortcut.available);

  return (
    <>
      <PageHeader
        title={user ? t.home.greeting(user.displayName.split(' ')[0] ?? '') : t.home.hello}
        description={
          <p>
            {ministry.ministry.kind === 'group'
              ? t.home.ministryAndRole(ministry.ministry.name, ministry.roleName)
              : ministry.ministry.name}
          </p>
        }
        actions={
          canCreate && (
            <>
              <ButtonLink href="/events/new">{t.events.new}</ButtonLink>
              {features.catalog && (
                <ButtonLink href="/songs/new" variant="outline">
                  {t.library.contribute}
                </ButtonLink>
              )}
            </>
          )
        }
      />
      <InProgressEvents events={phases.inProgress} />
      <section className="grid gap-3" aria-labelledby="upcoming-title">
        <h2 id="upcoming-title">{t.events.upcomingList}</h2>
        {events.isPending && <LoadingState />}
        {events.isError && (
          <ErrorState error={events.error} onRetry={() => void events.refetch()} />
        )}
        {events.isSuccess && upcoming.length === 0 && (
          <EmptyState
            title={t.events.noneTitle}
            message={t.home.createNext}
            action={
              canCreate ? <ButtonLink href="/events/new">{t.events.create}</ButtonLink> : undefined
            }
          />
        )}
        {upcoming.length > 0 && <EventList label={t.events.upcomingList} events={upcoming} />}
      </section>
      <section className="mt-10 grid gap-2 border-t border-border pt-6 text-sm">
        <p className="text-muted-foreground">{t.home.shortcuts}</p>
        <div className="flex flex-wrap gap-2">
          {shortcuts.map((shortcut) => (
            <ButtonLink key={shortcut.href} href={shortcut.href} variant="outline" size="sm">
              {shortcut.label}
            </ButtonLink>
          ))}
        </div>
      </section>
    </>
  );
}
