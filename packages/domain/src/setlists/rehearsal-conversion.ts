import type { MomentsType } from '../events/song-scope';
import type { EventType } from '../events/types';
import { massMoments } from '../liturgy/mass-structure';
import type { LiturgicalDay } from '../liturgy/types';
import { fail, ok, type Result } from '../shared/result';
import { checkMomentNames } from './moments';
import type { SetlistDraft, SetlistItem, SetlistRevision } from './types';

export type RehearsalSetlistRefusal = 'rehearsal-without-moments' | 'published-moments-differ';

export interface ConvertedSetlist {
  /** O tipo do evento em que o ensaio se transforma. */
  readonly type: MomentsType;
  readonly draft: SetlistDraft;
}

/**
 * O rascunho num evento do tipo dos momentos. O tipo do evento passa a dizê-los, e a missa não
 * guarda os vazios: eles vêm do dia litúrgico (BR75).
 */
const inEventOf = (type: MomentsType, { items, moments }: SetlistDraft): SetlistDraft =>
  type === 'mass' || !moments?.length ? { items } : { items, moments };

/** O evento novo conseguiria ler, como está, o que os músicos já têm. */
function fitsEventOf(type: MomentsType, { items, momentsType = type }: SetlistRevision): boolean {
  return momentsType === type && checkMomentNames(type, { items }) === null;
}

/** O repertório do ensaio que vira missa, retiro ou casamento (BR77). */
export function convertRehearsalSetlist(
  draft: SetlistDraft,
  published: SetlistRevision | null,
): Result<ConvertedSetlist, RehearsalSetlistRefusal> {
  const type = draft.momentsType;
  if (!type) return fail('rehearsal-without-moments');
  if (published && !fitsEventOf(type, published)) return fail('published-moments-differ');
  return ok({ type, draft: inEventOf(type, draft) });
}

export interface SetlistSource {
  readonly draft: SetlistDraft;
  readonly published: SetlistRevision | null;
}

/**
 * O que o repertório dá a uma cópia num evento de `type`: a publicação ou, sem ela, o rascunho, com
 * os momentos vazios (RF29). Do ensaio ao evento que ele prepara (BR77), vale o que tiver os
 * momentos desse evento.
 */
export function setlistCopyFor(type: EventType, { draft, published }: SetlistSource): SetlistDraft {
  const publication = published && {
    items: published.items,
    ...(published.momentsType ? { momentsType: published.momentsType } : {}),
  };
  const usual = publication ?? draft;
  if (type === 'rehearsal') return usual;
  const prepared = [usual, draft].find(({ momentsType }) => momentsType === type);
  return prepared?.momentsType ? inEventOf(prepared.momentsType, prepared) : usual;
}

/** A missa continua com a música do Glória num dia sem ele; a tela avisa (BR77). */
export const hasLeftoverGloria = (items: readonly SetlistItem[], day: LiturgicalDay | null) =>
  !massMoments(day).includes('gloria') && items.some(({ moment }) => moment === 'gloria');
