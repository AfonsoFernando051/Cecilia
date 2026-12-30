import { EVENT_TYPES } from '@missa/domain';
import type { SetlistShareStatus, SetlistSharingApi, SharedSetlistDto } from '../ports';
import { requester, type Send } from './http';
import { instant, sha256 } from './offline';
import {
  dictionaryOf,
  optionalCapo,
  optionalMelody,
  flag,
  integer,
  listOf,
  nullable,
  oneOf,
  record,
  optionalMomentsType,
  text,
} from './responses';
import { parseLinks, parseMoment } from './songs';

function parseStatus(value: unknown): SetlistShareStatus {
  const status = record(value);
  return {
    canShare: flag(status.canShare),
    activeLinks: integer(status.activeLinks),
    sharedSince: nullable(instant)(status.sharedSince),
  };
}

function parseShared(value: unknown): SharedSetlistDto {
  const shared = record(value);
  const source = record(shared.source);
  const event = record(shared.event);
  return {
    code: text(shared.code),
    source: { name: text(source.name), personal: flag(source.personal) },
    event: {
      title: text(event.title),
      type: oneOf(EVENT_TYPES, event.type),
      startsAt: instant(event.startsAt),
      endDate: nullable(text)(event.endDate),
      timezone: text(event.timezone),
    },
    revision: integer(shared.revision),
    publishedAt: instant(shared.publishedAt),
    ...optionalMomentsType(shared),
    items: listOf((entry) => {
      const item = record(entry);
      return {
        itemKey: text(item.itemKey),
        songId: text(item.songId),
        songVersionId: text(item.songVersionId),
        hash: sha256(item.hash),
        songTitle: text(item.songTitle),
        originalKey: text(item.originalKey),
        ...optionalMelody(item),
        eventKey: text(item.eventKey),
        ...optionalCapo(item),
        moment: nullable(parseMoment)(item.moment),
        momentName: nullable(text)(item.momentName),
        links: parseLinks(item.links),
      };
    })(shared.items),
    payloads: dictionaryOf(text)(shared.payloads),
  };
}

const sharePath = (eventId: string) => `/events/${encodeURIComponent(eventId)}/setlist/share`;

/** Compartilhamento do repertório publicado por link (BR40, ADR-041). */
export function createHttpSharingApi(send: Send, sendPublic: Send): SetlistSharingApi {
  const ask = requester(send);
  const askPublic = requester(sendPublic);
  return {
    status: (eventId) => ask(sharePath(eventId), parseStatus),
    create: (eventId) =>
      ask(
        sharePath(eventId),
        (value) => ({ code: text(record(value).code) }),
        { method: 'POST' },
        201,
      ),
    stop: (eventId) => ask(sharePath(eventId), () => undefined, { method: 'DELETE' }, 204),
    open: (code) => askPublic(`/shared-setlists/${encodeURIComponent(code)}`, parseShared),
  };
}
