import { describe, expect, it } from 'vitest';
import { publishedPosition } from './published-position';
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

describe('publishedPosition', () => {
  it('counts from one, in the order the musicians play', () => {
    expect(publishedPosition(published, item('a'))).toBe(1);
    expect(publishedPosition(published, item('b'))).toBe(2);
  });

  it('tells apart the same song played twice', () => {
    expect(publishedPosition(published, item('c', 'song-a'))).toBe(3);
  });

  it('follows the publication, not the draft, whatever its key and capo', () => {
    const changedInTheDraft = { ...item('b'), eventKey: 'D', capo: 2 };

    expect(publishedPosition(published, changedInTheDraft)).toBe(2);
  });

  it('has no position for a song that is not in the publication', () => {
    expect(publishedPosition(published, item('new'))).toBeNull();
    expect(publishedPosition(published, item('a', 'another-song'))).toBeNull();
    expect(publishedPosition(null, item('a'))).toBeNull();
  });
});
