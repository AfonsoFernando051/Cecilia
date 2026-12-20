import type { SetlistItem, SetlistRevision } from './types';

/**
 * A posição da música na publicação, a partir de 1, como o modo músico a conta. `null` se os
 * músicos não a veem: o repertório não foi publicado, ou a música só está no rascunho.
 */
export function publishedPosition(
  published: Pick<SetlistRevision, 'items'> | null,
  { itemKey, songId }: Pick<SetlistItem, 'itemKey' | 'songId'>,
): number | null {
  const index =
    published?.items.findIndex((item) => item.itemKey === itemKey && item.songId === songId) ?? -1;
  return index < 0 ? null : index + 1;
}
