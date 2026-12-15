import { describe, expect, it } from 'vitest';
import { EVENT_TYPES } from './types';
import { eventAcceptsPlaylist, songThemeOfEvent } from './song-scope';

describe('EVENT_TYPES', () => {
  it('has the fellowship event, for the songs outside the liturgy', () => {
    expect(EVENT_TYPES).toContain('fellowship');
  });

  it('has the novena event, for the nine days of prayer (BR41)', () => {
    expect(EVENT_TYPES).toContain('novena');
  });
});

describe('songThemeOfEvent', () => {
  it('limits the songs offered in a fellowship event to the fellowship category (BR30)', () => {
    expect(songThemeOfEvent('fellowship')).toBe('fellowship');
  });

  it.each(['mass', 'rehearsal', 'retreat', 'praise-adoration', 'novena'] as const)(
    'offers every song in a %s event',
    (type) => {
      expect(songThemeOfEvent(type)).toBeUndefined();
    },
  );
});

describe('eventAcceptsPlaylist (BR34)', () => {
  it.each(['rehearsal', 'praise-adoration', 'fellowship', 'novena'] as const)(
    'accepts a playlist in a %s event, which has a free list',
    (type) => {
      expect(eventAcceptsPlaylist(type)).toBe(true);
    },
  );

  it.each(['mass', 'retreat'] as const)(
    'does not accept a playlist in a %s event, which asks for moments',
    (type) => {
      expect(eventAcceptsPlaylist(type)).toBe(false);
    },
  );
});
