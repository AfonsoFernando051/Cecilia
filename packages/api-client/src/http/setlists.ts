import type { SetlistDraft, SetlistItem, SetlistRevision } from '@missa/domain';
import type {
  SetlistExportContent,
  SetlistExportFile,
  SetlistExportSource,
  SetlistState,
  SetlistsApi,
} from '../ports';
import { setlistFileTypes } from '../setlist-files';
import { ApiError } from '../errors';
import { requester, type Send } from './http';
import { optionalCapo, flag, integer, listOf, nullable, record, text } from './responses';
import { parseMoment } from './songs';

function parseItem(value: unknown): SetlistItem {
  const item = record(value);
  return {
    itemKey: text(item.itemKey),
    songId: text(item.songId),
    songVersionId: text(item.songVersionId),
    moment: nullable(parseMoment)(item.moment),
    momentName: nullable(text)(item.momentName),
    eventKey: text(item.eventKey),
    ...optionalCapo(item),
  };
}

function parseRevision(value: unknown): SetlistRevision {
  const revision = record(value);
  return {
    id: text(revision.id),
    number: integer(revision.number),
    items: listOf(parseItem)(revision.items),
    publishedAt: text(revision.publishedAt),
    publishedBy: text(revision.publishedBy),
  };
}

/** `moments` falta quando não há nenhum e em servidores anteriores aos momentos vazios. */
function parseDraft(value: unknown): SetlistDraft {
  const draft = record(value);
  const items = listOf(parseItem)(draft.items);
  return draft.moments === undefined ? { items } : { items, moments: listOf(text)(draft.moments) };
}

function parseState(value: unknown): SetlistState {
  const state = record(value);
  return {
    eventId: text(state.eventId),
    draft: parseDraft(state.draft),
    draftVersion: integer(state.draftVersion),
    published: nullable(parseRevision)(state.published),
    canEdit: flag(state.canEdit),
    canPublish: flag(state.canPublish),
  };
}

/** A API recusa campos desconhecidos em cada item. */
const itemBody = (item: SetlistItem) => ({
  itemKey: item.itemKey,
  songId: item.songId,
  songVersionId: item.songVersionId,
  moment: item.moment,
  momentName: item.momentName,
  eventKey: item.eventKey,
  ...(item.capo ? { capo: item.capo } : {}),
});

const setlistPath = (eventId: string) => `/events/${encodeURIComponent(eventId)}/setlist`;

/** Um corpo que não veio em bytes não é o arquivo pedido. */
function parseFile(body: unknown): ArrayBuffer {
  if (!(body instanceof ArrayBuffer)) throw new ApiError('server');
  return body;
}

export function createHttpSetlistsApi(send: Send) {
  const ask = requester(send);
  return {
    exportFile: (
      eventId: string,
      file: SetlistExportFile,
      source: SetlistExportSource,
      content?: SetlistExportContent,
    ) => {
      const query = content ? `?format=${content}` : '';
      return ask(`${setlistPath(eventId)}/${file}/${source}${query}`, parseFile, {
        fileType: setlistFileTypes[file],
      });
    },
    get: (eventId) => ask(setlistPath(eventId), parseState),
    saveDraft: (eventId, draft, expectedVersion) =>
      ask(`${setlistPath(eventId)}/draft`, parseState, {
        method: 'PUT',
        // Sempre com a lista: sem ela, o servidor entende um cliente antigo e mantém os vazios.
        body: { items: draft.items.map(itemBody), moments: draft.moments ?? [] },
        headers: { 'if-match': `"${expectedVersion}"` },
      }),
    publish: (eventId, idempotencyKey) =>
      ask(`${setlistPath(eventId)}/publish`, parseState, {
        method: 'POST',
        headers: { 'idempotency-key': idempotencyKey },
      }),
  } satisfies SetlistsApi;
}
