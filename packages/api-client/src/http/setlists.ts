import type { SetlistDraft, SetlistItem, SetlistRevision } from '@missa/domain';
import type {
  SetlistExportContent,
  SetlistExportFile,
  SetlistExportSource,
  SetlistState,
  SetlistsApi,
} from '../ports';
import { setlistFileTypes } from '../setlist-files';
import { requester, type Send } from './http';
import {
  file as parseFile,
  optionalCapo,
  optionalNotes,
  flag,
  integer,
  listOf,
  nullable,
  record,
  optionalMomentsType,
  text,
} from './responses';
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
    ...optionalNotes(item),
  };
}

function parseRevision(value: unknown): SetlistRevision {
  const revision = record(value);
  return {
    id: text(revision.id),
    number: integer(revision.number),
    items: listOf(parseItem)(revision.items),
    ...optionalMomentsType(revision),
    publishedAt: text(revision.publishedAt),
    publishedBy: text(revision.publishedBy),
  };
}

/** `moments` falta quando não há nenhum e em servidores anteriores aos momentos vazios. */
function parseDraft(value: unknown): SetlistDraft {
  const draft = record(value);
  const items = listOf(parseItem)(draft.items);
  return {
    items,
    ...(draft.moments === undefined ? {} : { moments: listOf(text)(draft.moments) }),
    ...optionalMomentsType(draft),
  };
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
  // Sem o campo, o servidor mantém as que tem; a lista vazia as apaga (BR71).
  ...(item.notes ? { notes: item.notes } : {}),
});

const setlistPath = (eventId: string) => `/events/${encodeURIComponent(eventId)}/setlist`;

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
        // Sempre com os dois: sem eles, o servidor entende um cliente antigo e mantém o que tem.
        body: {
          items: draft.items.map(itemBody),
          moments: draft.moments ?? [],
          momentsType: draft.momentsType ?? null,
        },
        headers: { 'if-match': `"${expectedVersion}"` },
      }),
    publish: (eventId, idempotencyKey) =>
      ask(`${setlistPath(eventId)}/publish`, parseState, {
        method: 'POST',
        headers: { 'idempotency-key': idempotencyKey },
      }),
  } satisfies SetlistsApi;
}
