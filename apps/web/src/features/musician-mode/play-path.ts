import { seriesIdOf, type MinistryEvent } from '@missa/domain';

interface PlayPathOptions {
  /** A data de onde a pessoa veio, para a saída voltar a ela (BR39). */
  readonly openedFrom: string;
  /** A posição da música, a partir de 1. */
  readonly item?: number;
}

/** O repertório no modo músico. O id dele é o mesmo em todas as datas do evento. */
export function playPath(setlistId: string, { openedFrom, item }: PlayPathOptions): string {
  const query = new URLSearchParams();
  if (openedFrom !== setlistId) query.set('event', openedFrom);
  if (item !== undefined) query.set('item', String(item));
  return query.size > 0 ? `/play/${setlistId}?${query}` : `/play/${setlistId}`;
}

export const playPathOf = (event: Pick<MinistryEvent, 'id' | 'seriesId'>): string =>
  playPath(seriesIdOf(event), { openedFrom: event.id });
