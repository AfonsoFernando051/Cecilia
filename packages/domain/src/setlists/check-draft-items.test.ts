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

  it('accepts any key, since every song can be transposed', () => {
    expect(checkDraftItems([{ ...item, eventKey: 'A' }], [], references())).toBeNull();
  });
});
