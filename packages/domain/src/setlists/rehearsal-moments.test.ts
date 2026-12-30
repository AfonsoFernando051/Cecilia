import { describe, expect, it } from 'vitest';
import {
  checkMomentNames,
  draftMoments,
  emptyMoments,
  keepEmptyMoments,
  momentsTypeOf,
  tidyMoments,
} from './moments';
import { hasUnpublishedChanges, publishRevision, setlistDraftReducer } from './setlist-draft';
import type { SetlistDraft, SetlistItem } from './types';

const item = (itemKey: string, change: Partial<SetlistItem> = {}): SetlistItem => ({
  itemKey,
  songId: `song-${itemKey}`,
  songVersionId: `version-${itemKey}`,
  moment: null,
  momentName: null,
  eventKey: 'G',
  ...change,
});
const shape = (draft: SetlistDraft) =>
  draftMoments(draft).map(({ momentName, items }) =>
    [momentName, ...items.map(({ itemKey }) => itemKey)].join(':'),
  );

/** Ensaio com momentos da missa: a entrada ainda sem música. */
const mass: SetlistDraft = {
  momentsType: 'mass',
  moments: ['entrance', 'gloria', 'final'],
  items: [item('g', { moment: 'gloria' }), item('f', { moment: 'final' })],
};
const wedding: SetlistDraft = {
  momentsType: 'wedding',
  moments: ['Entrada', 'Alianças'],
  items: [item('a', { momentName: 'Entrada' }), item('b', { momentName: 'Entrada' })],
};

describe('momentsTypeOf (BR76)', () => {
  it('comes from the event, except in a rehearsal, which chooses it', () => {
    expect(momentsTypeOf('mass', {})).toBe('mass');
    expect(momentsTypeOf('retreat', {})).toBe('retreat');
    expect(momentsTypeOf('novena', {})).toBeNull();
    expect(momentsTypeOf('rehearsal', {})).toBeNull();
    expect(momentsTypeOf('rehearsal', wedding)).toBe('wedding');
  });
});

describe('the moments of the mass in a rehearsal (BR76)', () => {
  it('follow the order of the rite, with the empty ones and the loose songs at the end', () => {
    const draft = {
      ...mass,
      moments: ['final', 'entrance', 'gloria'],
      items: [item('x'), ...mass.items],
    };

    expect(shape(draft)).toEqual(['entrance', 'gloria:g', 'final:f', ':x']);
    expect(emptyMoments(draft)).toEqual(['entrance']);
    expect(tidyMoments(draft)).toMatchObject({
      momentsType: 'mass',
      moments: ['entrance', 'gloria', 'final'],
    });
  });

  it('keeps the kind of moments through every edit', () => {
    const removed = setlistDraftReducer(mass, { type: 'remove', itemKey: 'g' });
    expect(removed.momentsType).toBe('mass');
    expect(shape(removed)).toEqual(['entrance', 'gloria', 'final:f']);

    const added = setlistDraftReducer(mass, { type: 'add-moment', momentName: 'psalm' });
    expect(shape(added)).toEqual(['entrance', 'gloria:g', 'psalm', 'final:f']);
  });

  it('goes back to a free list without any moment', () => {
    const last = { momentsType: 'mass', moments: ['final'], items: [] } as const;

    expect(setlistDraftReducer(last, { type: 'remove-moment', momentName: 'final' })).toEqual({
      items: [],
    });
  });
});

describe('checkMomentNames in a rehearsal', () => {
  it('follows the rules of the kind of moments chosen', () => {
    expect(checkMomentNames('rehearsal', mass)).toBeNull();
    expect(checkMomentNames('rehearsal', wedding)).toBeNull();
    expect(checkMomentNames('rehearsal', { ...mass, moments: ['Entrada'] })).toBe('unknown-moment');
    expect(checkMomentNames('rehearsal', { ...mass, moments: ['final', 'final'] })).toBe(
      'split-moment',
    );
    expect(checkMomentNames('rehearsal', { ...mass, items: wedding.items })).toBe(
      'moment-name-not-allowed',
    );
    expect(checkMomentNames('rehearsal', { ...wedding, items: mass.items })).toBe(
      'liturgical-moment-not-allowed',
    );
  });

  it('refuses the choice in the other types of event', () => {
    expect(checkMomentNames('wedding', wedding)).toBe('moments-type-not-allowed');
    expect(checkMomentNames('mass', mass)).toBe('moments-type-not-allowed');
    expect(checkMomentNames('wedding', { ...wedding, momentsType: null })).toBeNull();
  });
});

describe('applying and clearing the moments of a rehearsal', () => {
  it('keeps the songs, which start without a moment', () => {
    const next = setlistDraftReducer(
      { items: [item('x')] },
      { type: 'apply-moments', momentsType: 'mass', moments: ['entrance', 'final'] },
    );

    expect(next.momentsType).toBe('mass');
    expect(shape(next)).toEqual(['entrance', 'final', ':x']);
  });

  it('takes the moments away and keeps the songs in order', () => {
    const cleared = setlistDraftReducer(wedding, { type: 'clear-moments' });

    expect(cleared).toEqual({ items: [item('a'), item('b')] });
    expect(setlistDraftReducer(mass, { type: 'clear-moments' })).toEqual({
      items: [item('g'), item('f')],
    });
  });
});

describe('moving a song to another moment (BR74)', () => {
  const move = (itemKey: string, momentName: string | null) =>
    setlistDraftReducer(wedding, { type: 'move-to-moment', itemKey, momentName });

  it('puts it at the end of the chosen moment', () => {
    expect(shape(move('a', 'alianças'))).toEqual(['Entrada:b', 'Alianças:a']);
    expect(move('a', 'Alianças').items.at(-1)?.momentName).toBe('Alianças');
  });

  it('can leave it without a moment', () => {
    expect(shape(move('a', null))).toEqual(['Entrada:b', 'Alianças', ':a']);
  });

  it('ignores a moment that does not exist', () => {
    expect(move('a', 'Partilha')).toBe(wedding);
  });
});

describe('removing a moment and keeping its songs (BR74)', () => {
  it('leaves them without a moment, after the others', () => {
    const next = setlistDraftReducer(wedding, {
      type: 'remove-moment',
      momentName: 'Entrada',
      keepSongs: true,
    });
    expect(shape(next)).toEqual(['Alianças', ':a:b']);

    const loose = setlistDraftReducer(mass, {
      type: 'remove-moment',
      momentName: 'gloria',
      keepSongs: true,
    });
    expect(shape(loose)).toEqual(['entrance', 'final:f', ':g']);
    expect(loose.items.at(-1)?.moment).toBeNull();
  });
});

describe('keepEmptyMoments in a rehearsal', () => {
  it('keeps the kind of moments for clients that do not know it', () => {
    expect(keepEmptyMoments(mass, [...mass.items, item('x')])).toMatchObject({
      momentsType: 'mass',
      moments: ['entrance', 'gloria', 'final'],
    });
  });
});

describe('publishing a rehearsal with moments', () => {
  const publish = (draft: SetlistDraft) => {
    const result = publishRevision({
      draft,
      previous: null,
      id: 'revision',
      publishedAt: '2026-12-30T12:00:00.000Z',
      publishedBy: 'user',
    });
    if (!result.ok) throw new Error(result.error);
    return result.value;
  };

  it('publishes the kind of moments with the songs', () => {
    expect(publish(mass).momentsType).toBe('mass');
    expect(publish({ items: mass.items })).not.toHaveProperty('momentsType');
  });

  it('sees a change of kind as unpublished', () => {
    const loose = { items: [item('x')] };
    const divided: SetlistDraft = { ...loose, momentsType: 'mass', moments: ['final'] };

    expect(hasUnpublishedChanges(divided, publish(divided))).toBe(false);
    expect(hasUnpublishedChanges(loose, publish(divided))).toBe(true);
  });
});
