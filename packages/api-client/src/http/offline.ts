import type { OfflineApi, OfflineManifestDto } from '../ports';
import { requester, type Send } from './http';
import { ApiError } from '../errors';
import { dictionaryOf, integer, listOf, nullable, optional, record, text } from './responses';
import { parseMoment } from './songs';

const SHA_256 = /^[0-9a-f]{64}$/;

function sha256(value: unknown): string {
  const hash = text(value);
  if (!SHA_256.test(hash)) throw new ApiError('server', 'unexpected_response');
  return hash;
}

/** Um instante que existe: uma data ilegível nunca poderia vencer a cópia. */
function instant(value: unknown): string {
  const moment = text(value);
  if (Number.isNaN(Date.parse(moment))) throw new ApiError('server', 'unexpected_response');
  return moment;
}

function parseManifest(value: unknown): OfflineManifestDto {
  const manifest = record(value);
  return {
    eventId: text(manifest.eventId),
    eventTitle: text(manifest.eventTitle),
    revision: integer(manifest.revision),
    validUntil: instant(manifest.validUntil),
    items: listOf((entry) => {
      const item = record(entry);
      return {
        itemKey: text(item.itemKey),
        songVersionId: text(item.songVersionId),
        hash: sha256(item.hash),
        songTitle: text(item.songTitle),
        originalKey: text(item.originalKey),
        eventKey: text(item.eventKey),
        moment: nullable(parseMoment)(item.moment),
        momentName: nullable(text)(item.momentName),
        referenceUrl: optional(text)(item.referenceUrl),
      };
    })(manifest.items),
  };
}

function parsePackage(value: unknown) {
  const body = record(value);
  return { manifest: parseManifest(body.manifest), payloads: dictionaryOf(text)(body.payloads) };
}

/** O pacote de uma revisão publicada, lido do servidor. Guardar no aparelho é a DEM-021. */
export function createHttpOfflineApi(send: Send): OfflineApi {
  const ask = requester(send);
  return {
    // Para baixar, o servidor deixa de fora o que a autorização não concede (ADR-014).
    manifest: (eventId, purpose = 'read') =>
      ask(
        `/events/${encodeURIComponent(eventId)}/offline-manifest${
          purpose === 'download' ? '?purpose=download' : ''
        }`,
        parsePackage,
      ),
  };
}
