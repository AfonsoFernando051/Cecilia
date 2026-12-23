import type { SetlistItem } from './types';

export interface SetlistVersionReference {
  readonly songId: string;
  readonly publishable: boolean;
}

type DraftItemError = 'unknown-version' | 'unpublished-version';

/** A retirada da música preserva o item já gravado, na mesma versão. */
export function checkDraftItems(
  items: readonly SetlistItem[],
  current: readonly SetlistItem[],
  versions: ReadonlyMap<string, SetlistVersionReference>,
): DraftItemError | null {
  const previousItems = new Map(current.map((item) => [item.itemKey, item]));
  for (const item of items) {
    const version = versions.get(item.songVersionId);
    if (!version || version.songId !== item.songId) return 'unknown-version';

    const previous = previousItems.get(item.itemKey);
    const sameVersion = previous?.songVersionId === item.songVersionId;
    if (!version.publishable && !sameVersion) return 'unpublished-version';
  }
  return null;
}
