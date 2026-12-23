import { describe, expect, it } from 'vitest';
import { songLink } from './song-link';

describe('song link', () => {
  it('points to the song page on the configured origin, dropping any path', () => {
    expect(songLink('https://cecilia.example/api/v1', 'song-1')).toBe(
      'https://cecilia.example/songs/song-1',
    );
  });

  it('encodes the song id as a single path segment', () => {
    expect(songLink('https://cecilia.example', 'a/b?c#d')).toBe(
      'https://cecilia.example/songs/a%2Fb%3Fc%23d',
    );
  });

  it('rejects an empty id and origins that are not http or https', () => {
    expect(songLink('https://cecilia.example', '')).toBeNull();
    expect(songLink('javascript:alert(1)', 'song-1')).toBeNull();
    expect(songLink('not a url', 'song-1')).toBeNull();
  });
});
