'use client';

import { EVENT_TYPES, type EventType } from '@missa/domain';
import { useState } from 'react';
import { PageHeader } from '../../components/page-header';
import { EmptyState, ErrorState, LoadingState } from '../../components/states';
import { ButtonLink } from '../../components/ui/button';
import { SelectField } from '../../components/ui/field';
import { MinistryScope, type MinistryContextValue } from '../ministries/ministry-scope';
import { EventList, InProgressEvents } from './event-row';
import { useEventsByPhase, useMinistryEvents, useMessages } from '@missa/app-core';

type TypeFilter = EventType | 'all';

export function EventsScreen() {
  return <MinistryScope>{(scope) => <EventsContent {...scope} />}</MinistryScope>;
}

function EventsContent({ ministry, can }: MinistryContextValue) {
  const t = useMessages();
  const events = useMinistryEvents(ministry.ministry.id);
  const [type, setType] = useState<TypeFilter>('all');
  const { inProgress, upcoming, past } = useEventsByPhase(events.data);
  const matches = (event: { type: EventType }) => type === 'all' || event.type === type;
  const shownNow = inProgress.filter(matches);
  const shown = upcoming.filter(matches);
  const shownPast = past.filter(matches);

  return (
    <>
      <PageHeader
        eyebrow={ministry.ministry.name}
        title={t.navigation.events}
        actions={can('manage_events') && <ButtonLink href="/events/new">{t.events.new}</ButtonLink>}
      />
      <div className="mb-4 max-w-xs">
        <SelectField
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
      {events.isPending && <LoadingState />}
      {events.isError && <ErrorState error={events.error} onRetry={() => void events.refetch()} />}
      <InProgressEvents events={shownNow} />
      {events.isSuccess && shown.length === 0 && shownNow.length === 0 && (
        <EmptyState title={t.events.noneTitle} message={t.events.noneMessage} />
      )}
      {shown.length > 0 && (
        <section className="grid gap-3">
          {shownNow.length > 0 && <h2>{t.events.upcoming}</h2>}
          <EventList label={t.events.upcomingList} events={shown} />
        </section>
      )}
      {shownPast.length > 0 && (
        <section className="mt-10 grid gap-3">
          <h2>{t.events.past}</h2>
          <EventList label={t.events.pastList} events={shownPast} />
        </section>
      )}
    </>
  );
}
