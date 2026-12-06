'use client';

import { EmptyState, ErrorState, LoadingState } from '../../components/states';
import { PageHeader } from '../../components/page-header';
import { ButtonLink } from '../../components/ui/button';
import { EventList } from '../events/event-row';
import { useFeatures, useMinistryEvents, useSession, useUpcomingEvents } from '@missa/app-core';
import { MinistryScope, type MinistryContextValue } from '../ministries/ministry-scope';

const MAX_UPCOMING = 4;

export function DashboardScreen() {
  return <MinistryScope>{(scope) => <DashboardContent {...scope} />}</MinistryScope>;
}

function DashboardContent({ ministry, can }: MinistryContextValue) {
  const { user } = useSession();
  const events = useMinistryEvents(ministry.ministry.id);
  const upcoming = useUpcomingEvents(events.data)
    .filter((event) => event.status === 'scheduled')
    .slice(0, MAX_UPCOMING);
  const canCreate = can('manage_events');
  const features = useFeatures();
  const shortcuts = [
    { href: '/calendar', label: 'Calendário litúrgico', available: features.liturgy },
    { href: '/songs', label: 'Buscar músicas', available: features.catalog },
    { href: '/downloads', label: 'Downloads', available: features.downloads },
  ].filter((shortcut) => shortcut.available);

  return (
    <>
      <PageHeader
        title={user ? `Olá, ${user.displayName.split(' ')[0]}` : 'Olá'}
        description={
          <p>
            {ministry.ministry.name} · seu papel: {ministry.roleName}
          </p>
        }
        actions={
          canCreate && (
            <>
              <ButtonLink href="/events/new">Nova missa</ButtonLink>
              {features.catalog && (
                <ButtonLink href="/songs/new" variant="outline">
                  Contribuir com cifra
                </ButtonLink>
              )}
            </>
          )
        }
      />
      <section className="grid gap-3" aria-labelledby="upcoming-title">
        <h2 id="upcoming-title">Próximos eventos</h2>
        {events.isPending && <LoadingState />}
        {events.isError && (
          <ErrorState error={events.error} onRetry={() => void events.refetch()} />
        )}
        {events.isSuccess && upcoming.length === 0 && (
          <EmptyState
            title="Nenhum evento agendado"
            message={
              features.setlists
                ? 'Crie a próxima missa ou ensaio para preparar o repertório.'
                : 'Crie a próxima missa ou ensaio.'
            }
            action={
              canCreate ? <ButtonLink href="/events/new">Criar evento</ButtonLink> : undefined
            }
          />
        )}
        {upcoming.length > 0 && <EventList label="Próximos eventos" events={upcoming} />}
      </section>
      {shortcuts.length > 0 && (
        <section className="mt-10 grid gap-2 border-t border-border pt-6 text-sm">
          <p className="text-muted-foreground">Atalhos</p>
          <div className="flex flex-wrap gap-2">
            {shortcuts.map((shortcut) => (
              <ButtonLink key={shortcut.href} href={shortcut.href} variant="outline" size="sm">
                {shortcut.label}
              </ButtonLink>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
