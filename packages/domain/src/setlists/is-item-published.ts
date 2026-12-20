import type { SetlistItem, SetlistRevision } from './types';

/** Os músicos veem esta música: ela está na publicação, e não só no rascunho. */
export const isItemPublished = (
  published: Pick<SetlistRevision, 'items'> | null,
  { itemKey, songId }: Pick<SetlistItem, 'itemKey' | 'songId'>,
): boolean =>
  published?.items.some((item) => item.itemKey === itemKey && item.songId === songId) ?? false;
