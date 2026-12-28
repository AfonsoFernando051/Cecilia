import { EVENT_TYPES } from '@missa/domain';
import type { EventGuests, EventGuestsApi, EventHost, EventInvitationPreview } from '../ports';
import { parseEvent } from './events';
import { requester, type Send } from './http';
import { flag, integer, listOf, nullable, oneOf, record, text } from './responses';

function parseHost(value: unknown): EventHost {
  const host = record(value);
  return { name: text(host.name), personal: flag(host.personal) };
}

function parseGuests(value: unknown): EventGuests {
  const { activeLinks, guests } = record(value);
  return {
    activeLinks: integer(activeLinks),
    guests: listOf((entry) => {
      const guest = record(entry);
      return { userId: text(guest.userId), displayName: text(guest.displayName) };
    })(guests),
  };
}

function parsePreview(value: unknown): EventInvitationPreview {
  const preview = record(value);
  const event = record(preview.event);
  return {
    host: parseHost(preview.host),
    event: {
      title: text(event.title),
      type: oneOf(EVENT_TYPES, event.type),
      startsAt: text(event.startsAt),
      endDate: nullable(text)(event.endDate),
      endTime: nullable(text)(event.endTime),
      timezone: text(event.timezone),
      location: text(event.location),
    },
  };
}

const nothing = () => undefined;

/** Convites para tocar num evento, no modo real (BR62, ADR-055). */
export function createHttpEventGuestsApi(send: Send, sendPublic: Send): EventGuestsApi {
  const ask = requester(send);
  const askPublic = requester(sendPublic);
  const event = (eventId: string) => `/events/${encodeURIComponent(eventId)}`;
  const invitation = (code: string) => `/event-invitations/${encodeURIComponent(code)}`;
  return {
    of: (eventId) => ask(`${event(eventId)}/guests`, parseGuests),
    createLink: (eventId) =>
      ask(
        `${event(eventId)}/guest-links`,
        (value) => ({ code: text(record(value).code) }),
        { method: 'POST' },
        201,
      ),
    stopLinks: (eventId) =>
      ask(`${event(eventId)}/guest-links`, nothing, { method: 'DELETE' }, 204),
    remove: (eventId, userId) =>
      ask(
        `${event(eventId)}/guests/${encodeURIComponent(userId)}`,
        nothing,
        { method: 'DELETE' },
        204,
      ),
    preview: (code) => askPublic(invitation(code), parsePreview),
    accept: (code) => ask(`${invitation(code)}/accept`, parseEvent, { method: 'POST' }),
    mine: () =>
      ask(
        '/me/guest-events',
        listOf((value) => {
          const entry = record(value);
          return { event: parseEvent(entry.event), host: parseHost(entry.host) };
        }),
      ),
  };
}
