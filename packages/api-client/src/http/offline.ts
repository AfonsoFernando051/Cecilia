import type { OfflineApi, OfflineManifestDto } from '../ports';
import { requester, type Send } from './http';
import { ApiError } from '../errors';
import {
  optionalCapo,
  optionalMelody,
  optionalNotes,
  parseRosterFunctions,
  dictionaryOf,
  integer,
  listOf,
  nullable,
  oneOf,
  record,
  text,
} from './responses';
import { parseLinks, parseMoment } from './songs';

const SHA_256 = /^[0-9a-f]{64}$/;

export function sha256(value: unknown): string {
  const hash = text(value);
  if (!SHA_256.test(hash)) throw new ApiError('server', 'unexpected_response');
  return hash;
}

/** Um instante que existe: uma data ilegível nunca poderia vencer a cópia. */
export function instant(value: unknown): string {
  const moment = text(value);
  if (Number.isNaN(Date.parse(moment))) throw new ApiError('server', 'unexpected_response');
  return moment;
}

function parseManifest(value: unknown): OfflineManifestDto {
  const manifest = record(value);
  return {
    // Ausente no repertório de um evento e nas respostas de servidores anteriores às playlists.
    ...(manifest.kind === undefined
      ? {}
      : { kind: oneOf<'event' | 'playlist'>(['event', 'playlist'], manifest.kind) }),
    eventId: text(manifest.eventId),
    eventTitle: text(manifest.eventTitle),
    revision: integer(manifest.revision),
    validUntil: instant(manifest.validUntil),
    ...(manifest.ownFunctions === undefined
      ? {}
      : { ownFunctions: parseRosterFunctions(manifest.ownFunctions) }),
    items: listOf((entry) => {
      const item = record(entry);
      return {
        itemKey: text(item.itemKey),
        ...(item.songId === undefined ? {} : { songId: text(item.songId) }),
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
        ...optionalNotes(item),
        ...(item.personalNote === undefined ? {} : { personalNote: text(item.personalNote) }),
      };
    })(manifest.items),
  };
}

export function parsePackage(value: unknown) {
  const body = record(value);
  return { manifest: parseManifest(body.manifest), payloads: dictionaryOf(text)(body.payloads) };
}

/** O pacote de uma revisão publicada, lido do servidor. Guardar no aparelho é a DEM-021. */
export function createHttpOfflineApi(send: Send): OfflineApi {
  const ask = requester(send);
  return {
    manifest: (eventId) =>
      ask(`/events/${encodeURIComponent(eventId)}/offline-manifest`, parsePackage),
  };
}
