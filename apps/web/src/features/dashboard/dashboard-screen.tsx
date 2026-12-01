'use client';

import { EmptyState, ErrorState, LoadingState } from '../../components/states';
import { PageHeader } from '../../components/page-header';
import { ButtonLink } from '../../components/ui/button';
import { EventList } from '../events/event-row';
import { useMinistryEvents, useUpcomingEvents } from '../events/queries';
import { MinistryScope, type MinistryContextValue } from '../ministries/ministry-scope';
import { useSession } from '../session/session';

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

  return (
    <>
      <PageHeader
        eyebrow={ministry.ministry.community}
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
              <ButtonLink href="/songs/new" variant="outline">
                Contribuir com cifra
              </ButtonLink>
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
            message="Crie a próxima missa ou ensaio para preparar o repertório."
            action={
              canCreate ? <ButtonLink href="/events/new">Criar evento</ButtonLink> : undefined
            }
          />
        )}
        {upcoming.length > 0 && <EventList label="Próximos eventos" events={upcoming} />}
      </section>
      <section className="mt-10 grid gap-2 border-t border-border pt-6 text-sm">
        <p className="text-muted-foreground">Atalhos</p>
        <div className="flex flex-wrap gap-2">
          <ButtonLink href="/calendar" variant="outline" size="sm">
            Calendário litúrgico
          </ButtonLink>
          <ButtonLink href="/songs" variant="outline" size="sm">
            Buscar músicas
          </ButtonLink>
          <ButtonLink href="/downloads" variant="outline" size="sm">
            Downloads
          </ButtonLink>
        </div>
      </section>
    </>
  );
}
