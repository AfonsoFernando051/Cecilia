import type { SetlistState } from '@missa/api-client';
import type { MinistryEvent, MomentsType } from '@missa/domain';

/**
 * O tipo do evento que um ensaio prepara: o dos momentos do repertório salvo (BR77). Quem não vê o
 * rascunho se guia pela publicação; o servidor confere. `null` fora do ensaio com momentos.
 */
export function preparedEventType(
  event: Pick<MinistryEvent, 'type'>,
  setlist: Pick<SetlistState, 'canEdit' | 'draft' | 'published'> | undefined,
): MomentsType | null {
  if (event.type !== 'rehearsal' || !setlist) return null;
  const { momentsType } = setlist.canEdit ? setlist.draft : (setlist.published ?? {});
  return momentsType ?? null;
}
