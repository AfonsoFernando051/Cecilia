'use client';

import { EVENT_TYPES, type EventType } from '@missa/domain';
import { useRef, useState } from 'react';
import { PageHeader } from '../../components/page-header';
import { EmptyState, ErrorState, LoadingState } from '../../components/states';
import { Button, ButtonLink } from '../../components/ui/button';
import { SelectField } from '../../components/ui/field';
import { GuestEvents } from '../event-guests/guest-events';
import { MinistryScope, type MinistryContextValue } from '../ministries/ministry-scope';
import { EventList, InProgressEvents } from './event-row';
import { useEventsByPhase, useGuestEvents, useMinistryEvents, useMessages } from '@missa/app-core';

type TypeFilter = EventType | 'all';

export function EventsScreen() {
  return <MinistryScope>{(scope) => <EventsContent {...scope} />}</MinistryScope>;
}

function EventsContent({ ministry, can }: MinistryContextValue) {
  const t = useMessages();
  const events = useMinistryEvents(ministry.ministry.id);
  const guest = useGuestEvents();
  const [type, setType] = useState<TypeFilter>('all');
  const { inProgress, upcoming, past } = useEventsByPhase(events.data);
  const matches = (event: { type: EventType }) => type === 'all' || event.type === type;
  const shownNow = inProgress.filter(matches);
  const shown = upcoming.filter(matches);
  const shownPast = past.filter(matches);
  const filter = useRef<HTMLSelectElement>(null);
  const nothingAhead = events.isSuccess && shown.length === 0 && shownNow.length === 0;
  const clearFilter = () => {
    setType('all');
    // O botão some com o estado vazio: o foco volta ao filtro, e não ao começo da página.
    filter.current?.focus();
  };

  return (
    <>
      <PageHeader
        eyebrow={ministry.ministry.name}
        title={t.navigation.events}
        actions={can('manage_events') && <ButtonLink href="/events/new">{t.events.new}</ButtonLink>}
      />
      {/* Filtrar só serve com mais de um tipo; escolhido um, ele fica para poder voltar a Todos. */}
      {(type !== 'all' || new Set(events.data?.map((event) => event.type)).size > 1) && (
        <div className="mb-4 max-w-xs">
          <SelectField
            ref={filter}
            label={t.events.typeFilter}
            value={type}
            onChange={(e) => setType(e.currentTarget.value as TypeFilter)}
          >
            <option value="all">{t.events.allTypes}</option>
            {EVENT_TYPES.map((option) => (
              <option key={option} value={option}>
                {t.eventTypes[option]}
              </option>
            ))}
          </SelectField>
        </div>
      )}
      {events.isPending && <LoadingState />}
      {events.isError && <ErrorState error={events.error} onRetry={() => void events.refetch()} />}
      <InProgressEvents events={shownNow} shareable={can('manage_events')} />
      {nothingAhead && type === 'all' && (
        <EmptyState
          title={t.events.noneTitle}
          message={can('manage_events') ? t.events.noneMessage : t.home.waitForEvents}
        />
      )}
      {nothingAhead && type !== 'all' && (
        <EmptyState
          title={
            shownPast.length > 0
              ? t.events.noneUpcomingOfType(t.eventTypes[type])
              : t.events.noneOfType(t.eventTypes[type])
          }
          message={t.events.noneOfTypeMessage}
          action={
            <Button variant="outline" onClick={clearFilter}>
              {t.events.clearFilter}
            </Button>
          }
        />
      )}
      {shown.length > 0 && (
        <section className="grid gap-3">
          {shownNow.length > 0 && <h2>{t.events.upcoming}</h2>}
          <EventList
            label={t.events.upcomingList}
            events={shown}
            tone="next"
            shareable={can('manage_events')}
          />
        </section>
      )}
      <div className="mt-10 empty:hidden">
        <GuestEvents guest={guest} shows={matches} />
      </div>
      {shownPast.length > 0 && (
        <section className="mt-10 grid gap-3">
          <h2>{t.events.past}</h2>
          <EventList label={t.events.pastList} events={shownPast} tone="past" />
        </section>
      )}
    </>
  );
}
