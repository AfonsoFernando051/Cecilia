import { describe, expect, it } from 'vitest';
import { ApiError, isApiError } from './errors';
import { queryKeys } from './query-keys';

describe('queryKeys', () => {
  it('builds distinct, stable keys per resource and parameter', () => {
    const keys = [
      queryKeys.ministry('a'),
      queryKeys.events('a'),
      queryKeys.event('a'),
      queryKeys.songs({ query: 'x', page: 1, pageSize: 10 }),
      queryKeys.artists({ query: 'x', page: 1, pageSize: 10 }),
      queryKeys.artist('a'),
      queryKeys.song('a'),
      queryKeys.songVersion('a'),
      queryKeys.liturgyDay('2026-12-06'),
      queryKeys.liturgyMonth(2026, 12),
      queryKeys.suggestions('2026-12-06', 'entrance'),
      queryKeys.setlist('a'),
      queryKeys.offlineManifest('a'),
      queryKeys.playlists,
      queryKeys.playlist('a'),
      queryKeys.offlinePlaylist('a'),
    ].map((key) => JSON.stringify(key));

    expect(new Set(keys).size).toBe(keys.length);
    expect(queryKeys.event('a')).toEqual(queryKeys.event('a'));
  });

  it('scopes event lists by ministry', () => {
    expect(queryKeys.events('a')).not.toEqual(queryKeys.events('b'));
  });
});

describe('isApiError', () => {
  it('recognizes API errors only', () => {
    expect(isApiError(new ApiError('forbidden'))).toBe(true);
    expect(isApiError(new Error('x'))).toBe(false);
  });
});
