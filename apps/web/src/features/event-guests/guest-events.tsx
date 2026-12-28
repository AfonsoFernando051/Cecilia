'use client';

import { useClock, useMessages, type useGuestEvents } from '@missa/app-core';
import { eventPhase, type EventPhase, type MinistryEvent } from '@missa/domain';
import { useId } from 'react';
import { EventList } from '../events/event-row';

const TONES = { 'in-progress': 'now', upcoming: 'next', past: 'past' } as const;

/** Os eventos em que a pessoa toca como convidada, de qualquer ministério (BR62). */
export function GuestEvents({
  guest,
  shows,
}: {
  readonly guest: ReturnType<typeof useGuestEvents>;
  /** Quais mostrar: o Início deixa de fora os que já passaram. */
  readonly shows: (event: MinistryEvent, phase: EventPhase) => boolean;
}) {
  const t = useMessages();
  const now = useClock()();
  const titleId = useId();
  const events = guest.events.filter((event) => shows(event, eventPhase(event, now)));
  if (events.length === 0) return null;
  const noteOf = (event: MinistryEvent) => {
    const host = guest.hostOf(event.id);
    return host && t.eventInvite.hostedBy(host.name);
  };
  return (
    <section aria-labelledby={titleId} className="grid gap-3">
      <h2 id={titleId}>{t.eventInvite.asGuest}</h2>
      <EventList
        label={t.eventInvite.asGuest}
        events={events}
        tone={(event) => TONES[eventPhase(event, now)]}
        noteOf={noteOf}
      />
    </section>
  );
}
