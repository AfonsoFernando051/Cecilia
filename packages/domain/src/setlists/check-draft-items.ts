import type { VersionPermissions } from '../moderation/rights';
import { parseMediaReference } from './media-reference';
import type { SetlistItem } from './types';

export interface SetlistVersionReference {
  readonly songId: string;
  readonly publishable: boolean;
  readonly originalKey: string;
  readonly permissions: Pick<VersionPermissions, 'transposition'>;
}

type DraftItemError =
  'unknown-version' | 'unpublished-version' | 'transposition-not-allowed' | 'invalid-reference';

/** A retirada ou o fim da concessão preserva o uso já gravado no mesmo item (ADR-014). */
export function checkDraftItems(
  items: readonly SetlistItem[],
  current: readonly SetlistItem[],
  versions: ReadonlyMap<string, SetlistVersionReference>,
): DraftItemError | null {
  const previousItems = new Map(current.map((item) => [item.itemKey, item]));
  for (const item of items) {
    const version = versions.get(item.songVersionId);
    if (!version || version.songId !== item.songId) return 'unknown-version';
    if (item.referenceUrl && !parseMediaReference(item.referenceUrl)) return 'invalid-reference';

    const previous = previousItems.get(item.itemKey);
    const sameVersion = previous?.songVersionId === item.songVersionId;
    if (!version.publishable && !sameVersion) return 'unpublished-version';
    const keepsKey = sameVersion && previous.eventKey === item.eventKey;
    if (item.eventKey !== version.originalKey && !version.permissions.transposition && !keepsKey) {
      return 'transposition-not-allowed';
    }
  }
  return null;
}
