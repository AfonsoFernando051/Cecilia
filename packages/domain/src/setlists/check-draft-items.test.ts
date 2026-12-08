import { describe, expect, it } from 'vitest';
import { checkDraftItems, type SetlistVersionReference } from './check-draft-items';
import type { SetlistItem } from './types';

const item: SetlistItem = {
  itemKey: 'entrance',
  songVersionId: 'v1',
  songId: 'song',
  eventKey: 'D',
  moment: 'entrance',
  momentName: null,
};

const version: SetlistVersionReference = {
  songId: item.songId,
  publishable: true,
  originalKey: 'G',
  permissions: { transposition: false },
};

const references = (overrides: Partial<SetlistVersionReference> = {}) =>
  new Map([[item.songVersionId, { ...version, ...overrides }]]);

describe('checkDraftItems', () => {
  it('requires every referenced version to belong to the specified song', () => {
    for (const reference of [{ songId: 'other' }, { songVersionId: 'missing' }]) {
      expect(checkDraftItems([{ ...item, ...reference }], [item], references())).toBe(
        'unknown-version',
      );
    }
  });

  it('keeps a removed song in the same item and key', () => {
    expect(checkDraftItems([item], [item], references({ publishable: false }))).toBeNull();
  });

  it('refuses a new occurrence of a removed song', () => {
    expect(
      checkDraftItems(
        [{ ...item, itemKey: 'another' }],
        [item],
        references({ publishable: false }),
      ),
    ).toBe('unpublished-version');
  });

  it('accepts the original key or a granted transposition', () => {
    expect(
      checkDraftItems([{ ...item, eventKey: version.originalKey }], [], references()),
    ).toBeNull();
    expect(
      checkDraftItems([item], [], references({ permissions: { transposition: true } })),
    ).toBeNull();
  });

  it('requires a grant for a new transposition, even if another version had the same key', () => {
    for (const previous of [
      { ...item, eventKey: 'A' },
      { ...item, songVersionId: 'older' },
    ]) {
      expect(checkDraftItems([item], [previous], references())).toBe('transposition-not-allowed');
    }
  });
});
