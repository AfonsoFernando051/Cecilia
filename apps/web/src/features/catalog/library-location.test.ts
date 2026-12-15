import { describe, expect, it } from 'vitest';
import { fromLibrary, libraryBackOf } from './library-location';

describe('the library a song or an artist was opened from', () => {
  it('is the whole library when the page was opened directly', () => {
    expect(libraryBackOf(null)).toBe('/songs');
    expect(libraryBackOf('')).toBe('/songs');
  });

  it('keeps the search, the filters and the page it came from', () => {
    expect(libraryBackOf('/songs?q=a+barca&page=2')).toBe('/songs?q=a+barca&page=2');
    expect(libraryBackOf('/songs')).toBe('/songs');
  });

  it.each([
    'https://example.test/songs',
    '//example.test/songs?q=a',
    '/events',
    '/songs/song-gloria',
    'javascript:alert(1)',
  ])('ignores %s, which is not the library', (back) => {
    expect(libraryBackOf(back)).toBe('/songs');
  });
});

describe('a page opened from the library', () => {
  it('carries no way back from the whole library', () => {
    expect(fromLibrary('/songs/song-gloria', '/songs')).toBe('/songs/song-gloria');
  });

  it('carries the search, the filters and the page, and reads them back', () => {
    const path = fromLibrary('/songs/song-gloria', '/songs?q=a+barca&page=2');

    expect(path).toBe('/songs/song-gloria?back=%2Fsongs%3Fq%3Da%2Bbarca%26page%3D2');
    expect(libraryBackOf(new URL(path, 'https://cecilia.test').searchParams.get('back'))).toBe(
      '/songs?q=a+barca&page=2',
    );
  });
});
