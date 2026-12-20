import { describe, expect, it } from 'vitest';
import { isItemPublished } from './is-item-published';
import type { SetlistItem } from './types';

const item = (itemKey: string, songId = `song-${itemKey}`): SetlistItem => ({
  itemKey,
  songId,
  songVersionId: `${songId}-v1`,
  eventKey: 'C',
  moment: null,
  momentName: null,
});
const published = { items: [item('a'), item('b'), item('c', 'song-a')] };

describe('isItemPublished', () => {
  it('knows the songs the musicians see, whatever the draft changed in them', () => {
    const changedInTheDraft = { ...item('b'), eventKey: 'D', capo: 2 };

    expect(isItemPublished(published, item('a'))).toBe(true);
    expect(isItemPublished(published, changedInTheDraft)).toBe(true);
  });

  it('tells a song repeated only in the draft from the published one', () => {
    expect(isItemPublished(published, item('c', 'song-a'))).toBe(true);
    expect(isItemPublished(published, item('d', 'song-a'))).toBe(false);
  });

  it('refuses another song in the place of the published one, and everything before publishing', () => {
    expect(isItemPublished(published, item('a', 'another-song'))).toBe(false);
    expect(isItemPublished(null, item('a'))).toBe(false);
  });
});
