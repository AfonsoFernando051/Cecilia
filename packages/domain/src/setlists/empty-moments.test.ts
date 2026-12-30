import { describe, expect, it } from 'vitest';
import {
  checkMomentNames,
  draftMoments,
  emptyMoments,
  hasMoment,
  keepEmptyMoments,
  tidyMoments,
} from './moments';
import { publishRevision, setlistDraftReducer } from './setlist-draft';
import type { SetlistDraft, SetlistItem } from './types';

const item = (itemKey: string, momentName: string | null): SetlistItem => ({
  itemKey,
  songId: `song-${itemKey}`,
  songVersionId: `version-${itemKey}`,
  moment: null,
  momentName,
  eventKey: 'G',
});

/** "Chegada" e "Envio" ainda sem música. */
const draft: SetlistDraft = {
  items: [item('a', 'Acolhida'), item('b', 'Adoração')],
  moments: ['Chegada', 'Acolhida', 'Envio', 'Adoração'],
};

const shape = (current: SetlistDraft) =>
  draftMoments(current).map(({ momentName, items }) =>
    [momentName, ...items.map(({ itemKey }) => itemKey)].join(':'),
  );

describe('draftMoments (BR73)', () => {
  it('shows the empty moments among the ones with songs, in order', () => {
    expect(shape(draft)).toEqual(['Chegada', 'Acolhida:a', 'Envio', 'Adoração:b']);
  });

  it('reads a draft saved before empty moments existed', () => {
    expect(shape({ items: draft.items })).toEqual(['Acolhida:a', 'Adoração:b']);
  });

  it('keeps the songs in the order of the items when the two lists disagree', () => {
    const swapped = { ...draft, moments: ['Adoração', 'Envio', 'Acolhida'] };

    expect(shape(swapped)).toEqual(['Acolhida:a', 'Adoração:b', 'Envio']);
  });

  it('keeps the songs without a moment', () => {
    expect(shape({ items: [item('a', null)], moments: ['Envio'] })).toEqual(['Envio', ':a']);
  });
});

describe('emptyMoments and hasMoment', () => {
  it('lists only the moments still without a song', () => {
    expect(emptyMoments(draft)).toEqual(['Chegada', 'Envio']);
  });

  it('finds a moment with or without songs, whatever the case and accents', () => {
    expect(hasMoment(draft, ' ENVIO ')).toBe(true);
    expect(hasMoment(draft, 'adoracao')).toBe(true);
    expect(hasMoment(draft, 'Partilha')).toBe(false);
  });
});

describe('tidyMoments', () => {
  it('lists every moment with a song, even when the client left it out', () => {
    expect(tidyMoments({ ...draft, moments: ['Envio'] }).moments).toEqual([
      'Envio',
      'Acolhida',
      'Adoração',
    ]);
  });

  it('leaves the list out when there is no named moment', () => {
    expect(tidyMoments({ items: [item('a', null)], moments: [] })).toEqual({
      items: [item('a', null)],
    });
  });
});

describe('keepEmptyMoments, for clients that do not know them', () => {
  it('keeps the empty moments in their place', () => {
    expect(shape(keepEmptyMoments(draft, draft.items))).toEqual(shape(draft));
  });

  it('does not bring back a moment whose songs were removed or renamed', () => {
    const items = [item('a', 'Boas-vindas')];

    expect(shape(keepEmptyMoments(draft, items))).toEqual(['Chegada', 'Envio', 'Boas-vindas:a']);
  });
});

describe('checkMomentNames with empty moments', () => {
  it('accepts them only where the team names the moments', () => {
    expect(checkMomentNames('wedding', draft)).toBeNull();
    expect(checkMomentNames('retreat', draft)).toBeNull();
    expect(checkMomentNames('mass', { items: [], moments: ['Envio'] })).toBe(
      'moment-name-not-allowed',
    );
    expect(checkMomentNames('rehearsal', { items: [], moments: ['Envio'] })).toBe(
      'moment-name-not-allowed',
    );
    expect(checkMomentNames('mass', { items: [], moments: [] })).toBeNull();
  });

  it('refuses two moments with the same name', () => {
    expect(checkMomentNames('wedding', { items: [], moments: ['Envio', 'envio '] })).toBe(
      'split-moment',
    );
  });
});

describe('setlistDraftReducer with empty moments', () => {
  it('adds an empty moment at the end, with a tidy name', () => {
    const next = setlistDraftReducer(draft, {
      type: 'add-moment',
      momentName: '  Bênção   final ',
    });

    expect(shape(next).at(-1)).toBe('Bênção final');
  });

  it('ignores an empty name or one already in use', () => {
    expect(setlistDraftReducer(draft, { type: 'add-moment', momentName: '  ' })).toBe(draft);
    expect(setlistDraftReducer(draft, { type: 'add-moment', momentName: 'envio' })).toBe(draft);
  });

  it('puts the first song in an empty moment without changing its place', () => {
    const next = setlistDraftReducer(draft, {
      type: 'add-to-named-moment',
      item: item('c', 'envio'),
    });

    expect(shape(next)).toEqual(['Chegada', 'Acolhida:a', 'Envio:c', 'Adoração:b']);
    expect(next.items.map(({ itemKey }) => itemKey)).toEqual(['a', 'c', 'b']);
  });

  it('keeps the moment when its last song is removed', () => {
    const next = setlistDraftReducer(draft, { type: 'remove', itemKey: 'a' });

    expect(shape(next)).toEqual(['Chegada', 'Acolhida', 'Envio', 'Adoração:b']);
  });

  it('keeps the moment of a draft that did not list its moments', () => {
    const next = setlistDraftReducer({ items: draft.items }, { type: 'remove', itemKey: 'a' });

    expect(shape(next)).toEqual(['Acolhida', 'Adoração:b']);
  });

  it('moves and renames an empty moment', () => {
    const moved = setlistDraftReducer(draft, {
      type: 'move-moment',
      momentName: 'Envio',
      offset: 1,
    });
    expect(shape(moved)).toEqual(['Chegada', 'Acolhida:a', 'Adoração:b', 'Envio']);

    const renamed = setlistDraftReducer(draft, {
      type: 'rename-moment',
      from: 'Envio',
      to: 'Despedida',
    });
    expect(shape(renamed)).toEqual(['Chegada', 'Acolhida:a', 'Despedida', 'Adoração:b']);
  });

  it('refuses to rename a moment to the name of an empty one', () => {
    const rename = { type: 'rename-moment', from: 'Acolhida', to: 'envio' } as const;

    expect(setlistDraftReducer(draft, rename)).toBe(draft);
  });

  it('removes a moment with its songs', () => {
    const next = setlistDraftReducer(draft, { type: 'remove-moment', momentName: 'Acolhida' });

    expect(shape(next)).toEqual(['Chegada', 'Envio', 'Adoração:b']);
  });

  it('keeps the empty moments when a song changes', () => {
    const next = setlistDraftReducer(draft, { type: 'set-key', itemKey: 'a', key: 'D' });

    expect(shape(next)).toEqual(shape(draft));
  });
});

describe('publishRevision with empty moments', () => {
  const publish = (current: SetlistDraft) =>
    publishRevision({
      draft: current,
      previous: null,
      id: 'revision-1',
      publishedAt: '2026-12-29T12:00:00.000Z',
      publishedBy: 'user-1',
    });

  it('publishes only the songs', () => {
    const result = publish(draft);

    expect(result.ok && Object.keys(result.value)).not.toContain('moments');
    expect(result.ok && result.value.items).toHaveLength(2);
  });

  it('refuses a setlist that only has empty moments', () => {
    expect(publish({ items: [], moments: ['Envio'] })).toEqual({
      ok: false,
      error: 'empty-setlist',
    });
  });
});
