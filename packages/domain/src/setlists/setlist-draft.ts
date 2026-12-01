import { LITURGICAL_MOMENTS, type LiturgicalMoment } from '../liturgy/types';
import { fail, ok, type Result } from '../shared/result';
import type { SetlistDraft, SetlistItem, SetlistRevision } from './types';

export type SetlistDraftAction =
  | { readonly type: 'add'; readonly item: SetlistItem }
  | { readonly type: 'insert-by-moment'; readonly item: SetlistItem }
  | { readonly type: 'remove'; readonly itemKey: string }
  | { readonly type: 'repeat'; readonly itemKey: string; readonly newItemKey: string }
  | { readonly type: 'move'; readonly itemKey: string; readonly offset: -1 | 1 }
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
  return { items: draft.items.map((item) => (item.itemKey === itemKey ? update(item) : item)) };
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
  return { items };
}

function moveItem(draft: SetlistDraft, itemKey: string, offset: -1 | 1): SetlistDraft {
  const from = draft.items.findIndex((item) => item.itemKey === itemKey);
  const to = from + offset;
  const moving = draft.items[from];
  if (!moving || to < 0 || to >= draft.items.length) return draft;
  const items = draft.items.filter((_, index) => index !== from);
  items.splice(to, 0, moving);
  return { items };
}

function repeatItem(draft: SetlistDraft, itemKey: string, newItemKey: string): SetlistDraft {
  const index = draft.items.findIndex((item) => item.itemKey === itemKey);
  const original = draft.items[index];
  if (!original) return draft;
  const items = [...draft.items];
  items.splice(index + 1, 0, { ...original, itemKey: newItemKey });
  return { items };
}

/** Edição do rascunho do repertório (RF14, RF15). Nunca altera o rascunho recebido. */
export function setlistDraftReducer(draft: SetlistDraft, action: SetlistDraftAction): SetlistDraft {
  switch (action.type) {
    case 'add':
      return { items: [...draft.items, action.item] };
    case 'insert-by-moment':
      return insertByMoment(draft, action.item);
    case 'remove':
      return draft.items.some((item) => item.itemKey === action.itemKey)
        ? { items: draft.items.filter((item) => item.itemKey !== action.itemKey) }
        : draft;
    case 'repeat':
      return repeatItem(draft, action.itemKey, action.newItemKey);
    case 'move':
      return moveItem(draft, action.itemKey, action.offset);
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
      publishedAt: input.publishedAt,
      publishedBy: input.publishedBy,
    }),
  );
}

const sameItem = (a: SetlistItem, b: SetlistItem | undefined) =>
  b !== undefined &&
  a.itemKey === b.itemKey &&
  a.songVersionId === b.songVersionId &&
  a.moment === b.moment &&
  a.eventKey === b.eventKey;

export function hasUnpublishedChanges(
  draft: SetlistDraft,
  published: SetlistRevision | null,
): boolean {
  if (!published) return true;
  if (draft.items.length !== published.items.length) return true;
  return draft.items.some((item, index) => !sameItem(item, published.items[index]));
}
