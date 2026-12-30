import type { MomentsType } from '../events/song-scope';
import { LITURGICAL_MOMENTS, type LiturgicalMoment } from '../liturgy/types';
import { fail, ok, type Result } from '../shared/result';
import {
  draftMoments,
  hasMoment,
  momentKey,
  normalizeMomentName,
  withMoments,
  type MomentGroup,
} from './moments';
import { setTeamNote } from './team-notes';
import type { NoteAudience, SetlistDraft, SetlistItem, SetlistRevision, TeamNote } from './types';

/** A versão inicial é sintética até a primeira gravação, salvo se já houver itens. */
export function hasSavedSetlistDraft(draft: SetlistDraft, version: number): boolean {
  return version > 1 || draft.items.length > 0;
}

export type SetlistDraftAction =
  | { readonly type: 'add'; readonly item: SetlistItem }
  | { readonly type: 'insert-by-moment'; readonly item: SetlistItem }
  | { readonly type: 'add-to-named-moment'; readonly item: SetlistItem }
  /** Os momentos de um template, num repertório que ainda não tem nenhum (BR74). */
  | {
      readonly type: 'apply-moments';
      /** O tipo dos momentos, no ensaio; `null` quando o evento já o decide. */
      readonly momentsType: MomentsType | null;
      readonly moments: readonly string[];
    }
  /** Volta à lista livre, com as músicas na ordem (BR76). */
  | { readonly type: 'clear-moments' }
  /** Para o fim de um momento de nome livre que já existe, ou para nenhum. */
  | {
      readonly type: 'move-to-moment';
      readonly itemKey: string;
      readonly momentName: string | null;
    }
  | { readonly type: 'add-moment'; readonly momentName: string }
  /** Leva junto as músicas do momento, a menos que elas fiquem sem momento. */
  | {
      readonly type: 'remove-moment';
      readonly momentName: string;
      readonly keepSongs?: boolean;
    }
  | { readonly type: 'move-moment'; readonly momentName: string; readonly offset: -1 | 1 }
  | { readonly type: 'rename-moment'; readonly from: string; readonly to: string }
  | { readonly type: 'remove'; readonly itemKey: string }
  | { readonly type: 'repeat'; readonly itemKey: string; readonly newItemKey: string }
  | { readonly type: 'move'; readonly itemKey: string; readonly offset: -1 | 1 }
  /** Na missa agrupada por momento: troca de lugar com a música vizinha do mesmo momento. */
  | { readonly type: 'move-in-moment'; readonly itemKey: string; readonly offset: -1 | 1 }
  | { readonly type: 'set-capo'; readonly itemKey: string; readonly capo: number }
  /** O texto vazio tira a anotação daquele público (BR71). */
  | {
      readonly type: 'set-note';
      readonly itemKey: string;
      readonly audience: NoteAudience;
      readonly text: string;
    }
  | { readonly type: 'set-key'; readonly itemKey: string; readonly key: string }
  | {
      readonly type: 'set-moment';
      readonly itemKey: string;
      readonly moment: LiturgicalMoment | null;
    }
  | { readonly type: 'reset'; readonly items: readonly SetlistItem[] };

function updateItem(
  draft: SetlistDraft,
  itemKey: string,
  update: (item: SetlistItem) => SetlistItem,
): SetlistDraft {
  if (!draft.items.some((item) => item.itemKey === itemKey)) return draft;
  return {
    ...draft,
    items: draft.items.map((item) => (item.itemKey === itemKey ? update(item) : item)),
  };
}

const momentOrder = (moment: LiturgicalMoment) => LITURGICAL_MOMENTS.indexOf(moment);

/** Insere antes do primeiro item de momento posterior no modelo; sem momento, vai para o fim. */
function insertByMoment(draft: SetlistDraft, item: SetlistItem): SetlistDraft {
  const { moment } = item;
  const position =
    moment === null
      ? -1
      : draft.items.findIndex(
          (other) => other.moment !== null && momentOrder(other.moment) > momentOrder(moment),
        );
  const items = [...draft.items];
  items.splice(position === -1 ? items.length : position, 0, item);
  return { ...draft, items };
}

function moveItem(draft: SetlistDraft, itemKey: string, offset: -1 | 1): SetlistDraft {
  const from = draft.items.findIndex((item) => item.itemKey === itemKey);
  const to = from + offset;
  const moving = draft.items[from];
  const neighbour = draft.items[to];
  // A música não muda de momento do retiro ao subir ou descer.
  if (!moving || !neighbour || momentKey(neighbour.momentName) !== momentKey(moving.momentName)) {
    return draft;
  }
  const items = draft.items.filter((_, index) => index !== from);
  items.splice(to, 0, moving);
  return { ...draft, items };
}

function moveInMoment(draft: SetlistDraft, itemKey: string, offset: -1 | 1): SetlistDraft {
  const from = draft.items.findIndex((item) => item.itemKey === itemKey);
  const moving = draft.items[from];
  if (!moving) return draft;
  const sameMoment = draft.items
    .map((item, index) => (item.moment === moving.moment ? index : -1))
    .filter((index) => index !== -1 && Math.sign(index - from) === offset);
  const to = offset === -1 ? sameMoment[sameMoment.length - 1] : sameMoment[0];
  if (to === undefined) return draft;
  const items = draft.items.filter((_, index) => index !== from);
  items.splice(to, 0, moving);
  return { ...draft, items };
}

const isNamed = (momentName: string) => (group: MomentGroup) =>
  momentKey(group.momentName) === momentKey(momentName);

/** Depois da última música do momento; um nome novo abre um momento no fim. */
function addToNamedMoment(draft: SetlistDraft, item: SetlistItem): SetlistDraft {
  const typed = normalizeMomentName(item.momentName ?? '');
  if (!typed) return draft;
  const isTarget = isNamed(typed);
  return withMoments(
    draft,
    draftMoments(addMoment(draft, typed)).map((group) =>
      isTarget(group)
        ? { ...group, items: [...group.items, { ...item, momentName: group.momentName }] }
        : group,
    ),
  );
}

/** Abre um momento vazio no fim. Recusa nome vazio ou já usado. */
function addMoment(draft: SetlistDraft, momentName: string): SetlistDraft {
  const name = normalizeMomentName(momentName);
  if (!name || hasMoment(draft, name)) return draft;
  return withMoments(draft, [...draftMoments(draft), { momentName: name, items: [] }]);
}

const withoutMoment = (item: SetlistItem): SetlistItem => ({
  ...item,
  moment: null,
  momentName: null,
});

/** As músicas que já existiam ficam depois dos momentos, em "Sem momento". */
function applyMoments(
  draft: SetlistDraft,
  moments: readonly string[],
  momentsType: MomentsType | null,
): SetlistDraft {
  if (draftMoments(draft).some((group) => group.momentName !== null)) return draft;
  const items = draft.items.map(withoutMoment);
  return { items, moments, ...(momentsType ? { momentsType } : {}) };
}

/** Junta as músicas ao grupo sem momento, que fica no fim. */
function appendLoose(
  groups: readonly MomentGroup[],
  loose: readonly SetlistItem[],
): readonly MomentGroup[] {
  const named = groups.filter((group) => group.momentName !== null);
  const already = groups.filter((group) => group.momentName === null).flatMap(({ items }) => items);
  return [...named, { momentName: null, items: [...already, ...loose.map(withoutMoment)] }];
}

function removeMoment(draft: SetlistDraft, momentName: string, keepSongs = false): SetlistDraft {
  const groups = draftMoments(draft);
  const isTarget = isNamed(momentName);
  const target = groups.find(isTarget);
  if (!target) return draft;
  const others = groups.filter((group) => !isTarget(group));
  return withMoments(draft, keepSongs ? appendLoose(others, target.items) : others);
}

function moveToMoment(
  draft: SetlistDraft,
  itemKey: string,
  momentName: string | null,
): SetlistDraft {
  const moving = draft.items.find((item) => item.itemKey === itemKey);
  if (!moving || (momentName !== null && !hasMoment(draft, momentName))) return draft;
  const rest = draftMoments(removeItem(draft, itemKey));
  if (momentName === null) return withMoments(draft, appendLoose(rest, [moving]));
  const isTarget = isNamed(momentName);
  return withMoments(
    draft,
    rest.map((group) =>
      isTarget(group)
        ? { ...group, items: [...group.items, { ...moving, momentName: group.momentName }] }
        : group,
    ),
  );
}

function moveMoment(draft: SetlistDraft, momentName: string, offset: -1 | 1): SetlistDraft {
  const groups = draftMoments(draft);
  const from = groups.findIndex(isNamed(momentName));
  const moving = groups[from];
  const to = from + offset;
  if (!moving || to < 0 || to >= groups.length) return draft;
  groups.splice(from, 1);
  groups.splice(to, 0, moving);
  return withMoments(draft, groups);
}

/** Recusa nome vazio ou de outro momento, que juntaria os dois. */
function renameMoment(draft: SetlistDraft, from: string, to: string): SetlistDraft {
  const name = normalizeMomentName(to);
  const taken = momentKey(name) !== momentKey(from) && hasMoment(draft, name);
  if (!name || taken) return draft;
  const isTarget = isNamed(from);
  return withMoments(
    draft,
    draftMoments(draft).map((group) =>
      isTarget(group)
        ? { momentName: name, items: group.items.map((item) => ({ ...item, momentName: name })) }
        : group,
    ),
  );
}

/** O momento continua no rascunho sem a última música (BR75). */
function removeItem(draft: SetlistDraft, itemKey: string): SetlistDraft {
  if (!draft.items.some((item) => item.itemKey === itemKey)) return draft;
  return withMoments(
    draft,
    draftMoments(draft)
      .map((group) => ({
        ...group,
        items: group.items.filter((item) => item.itemKey !== itemKey),
      }))
      .filter((group) => group.momentName !== null || group.items.length > 0),
  );
}

function repeatItem(draft: SetlistDraft, itemKey: string, newItemKey: string): SetlistDraft {
  const index = draft.items.findIndex((item) => item.itemKey === itemKey);
  const original = draft.items[index];
  if (!original) return draft;
  const items = [...draft.items];
  items.splice(index + 1, 0, { ...original, itemKey: newItemKey });
  return { ...draft, items };
}

/** Edição do rascunho do repertório (RF14, RF15). Nunca altera o rascunho recebido. */
export function setlistDraftReducer(draft: SetlistDraft, action: SetlistDraftAction): SetlistDraft {
  switch (action.type) {
    case 'add':
      return { ...draft, items: [...draft.items, action.item] };
    case 'insert-by-moment':
      return insertByMoment(draft, action.item);
    case 'add-to-named-moment':
      return addToNamedMoment(draft, action.item);
    case 'apply-moments':
      return applyMoments(draft, action.moments, action.momentsType);
    case 'clear-moments':
      return { items: draft.items.map(withoutMoment) };
    case 'move-to-moment':
      return moveToMoment(draft, action.itemKey, action.momentName);
    case 'add-moment':
      return addMoment(draft, action.momentName);
    case 'remove-moment':
      return removeMoment(draft, action.momentName, action.keepSongs);
    case 'move-moment':
      return moveMoment(draft, action.momentName, action.offset);
    case 'rename-moment':
      return renameMoment(draft, action.from, action.to);
    case 'remove':
      return removeItem(draft, action.itemKey);
    case 'repeat':
      return repeatItem(draft, action.itemKey, action.newItemKey);
    case 'move':
      return moveItem(draft, action.itemKey, action.offset);
    case 'move-in-moment':
      return moveInMoment(draft, action.itemKey, action.offset);
    case 'set-capo':
      return updateItem(draft, action.itemKey, (item) => ({ ...item, capo: action.capo }));
    case 'set-note':
      return updateItem(draft, action.itemKey, (item) => ({
        ...item,
        notes: setTeamNote(item.notes ?? [], action.audience, action.text),
      }));
    case 'set-key':
      return updateItem(draft, action.itemKey, (item) => ({ ...item, eventKey: action.key }));
    case 'set-moment':
      return updateItem(draft, action.itemKey, (item) => ({ ...item, moment: action.moment }));
    case 'reset':
      return { items: [...action.items] };
  }
}

export interface PublishInput {
  readonly draft: SetlistDraft;
  readonly previous: SetlistRevision | null;
  readonly id: string;
  readonly publishedAt: string;
  readonly publishedBy: string;
}

/** Cria uma revisão imutável a partir do rascunho (RF16, BR10). */
export function publishRevision(input: PublishInput): Result<SetlistRevision, 'empty-setlist'> {
  if (input.draft.items.length === 0) return fail('empty-setlist');
  const items = Object.freeze(input.draft.items.map((item) => Object.freeze({ ...item })));
  return ok(
    Object.freeze({
      id: input.id,
      number: (input.previous?.number ?? 0) + 1,
      items,
      ...(input.draft.momentsType ? { momentsType: input.draft.momentsType } : {}),
      publishedAt: input.publishedAt,
      publishedBy: input.publishedBy,
    }),
  );
}

const sameNotes = (a: readonly TeamNote[] = [], b: readonly TeamNote[] = []) =>
  a.length === b.length &&
  a.every(({ audience, text }, index) => {
    const other = b[index];
    return audience === other?.audience && text === other.text;
  });

const sameItem = (a: SetlistItem, b: SetlistItem | undefined) =>
  b !== undefined &&
  a.itemKey === b.itemKey &&
  a.songVersionId === b.songVersionId &&
  a.moment === b.moment &&
  a.momentName === b.momentName &&
  a.eventKey === b.eventKey &&
  (a.capo ?? 0) === (b.capo ?? 0) &&
  sameNotes(a.notes, b.notes);

export function hasUnpublishedChanges(
  draft: SetlistDraft,
  published: SetlistRevision | null,
): boolean {
  if (!published) return true;
  if ((draft.momentsType ?? null) !== (published.momentsType ?? null)) return true;
  if (draft.items.length !== published.items.length) return true;
  return draft.items.some((item, index) => !sameItem(item, published.items[index]));
}
