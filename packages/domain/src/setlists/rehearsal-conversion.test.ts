import { describe, expect, it } from 'vitest';
import type { MomentsType } from '../events/song-scope';
import type { LiturgicalDay } from '../liturgy/types';
import { checkMomentNames } from './moments';
import { convertRehearsalSetlist, hasLeftoverGloria, setlistCopyFor } from './rehearsal-conversion';
import type { SetlistDraft, SetlistItem, SetlistRevision } from './types';

const item = (itemKey: string, place: Partial<SetlistItem> = {}): SetlistItem => ({
  itemKey,
  songId: `song-${itemKey}`,
  songVersionId: `version-${itemKey}`,
  moment: null,
  momentName: null,
  eventKey: 'G',
  ...place,
});
const revision = (items: readonly SetlistItem[], momentsType?: MomentsType): SetlistRevision => ({
  id: 'r1',
  number: 1,
  items,
  ...(momentsType ? { momentsType } : {}),
  publishedAt: '2027-01-01T12:00:00.000Z',
  publishedBy: 'u1',
});

const mass: SetlistDraft = {
  momentsType: 'mass',
  moments: ['entrance', 'final'],
  items: [item('a', { moment: 'entrance', eventKey: 'A', capo: 2 }), item('b')],
};
const wedding: SetlistDraft = {
  momentsType: 'wedding',
  moments: ['Entrada', 'Alianças'],
  items: [item('a', { momentName: 'Entrada' })],
};

describe('the setlist of a rehearsal that becomes the event (BR77)', () => {
  it('gives the mass each song in its moment, key and capo, without the empty moments', () => {
    const result = convertRehearsalSetlist(mass, null);

    expect(result).toEqual({ ok: true, value: { type: 'mass', draft: { items: mass.items } } });
    expect(result.ok && checkMomentNames('mass', result.value.draft)).toBeNull();
  });

  it('keeps the empty moments of a wedding, which has no list of its own', () => {
    const result = convertRehearsalSetlist(wedding, null);

    const draft = { items: wedding.items, moments: ['Entrada', 'Alianças'] };
    expect(result).toEqual({ ok: true, value: { type: 'wedding', draft } });
    expect(checkMomentNames('wedding', draft)).toBeNull();
  });

  it('refuses a free list, which says nothing about the event to become', () => {
    expect(convertRehearsalSetlist({ items: [item('a')] }, null)).toEqual({
      ok: false,
      error: 'rehearsal-without-moments',
    });
  });

  it('asks for a new publication when the last one has other moments', () => {
    const error = { ok: false, error: 'published-moments-differ' };

    expect(convertRehearsalSetlist(mass, revision(wedding.items, 'wedding'))).toEqual(error);
    expect(
      convertRehearsalSetlist({ ...wedding, momentsType: 'retreat' }, revision([], 'wedding')),
    ).toEqual(error);
  });

  it('accepts a publication with the same moments or from before the rehearsal had any', () => {
    expect(convertRehearsalSetlist(mass, revision(mass.items, 'mass')).ok).toBe(true);
    expect(convertRehearsalSetlist(wedding, revision([item('a')])).ok).toBe(true);
  });

  it('refuses a publication that the new type would not accept', () => {
    const rite = revision([item('a', { moment: 'final' })]);
    expect(convertRehearsalSetlist(wedding, rite).ok).toBe(false);
  });
});

describe('what a setlist gives to its copy (RF29, BR77)', () => {
  it('is the publication, or the draft with its empty moments', () => {
    const published = revision([item('x')]);

    expect(setlistCopyFor('mass', { draft: { items: [item('a')] }, published }).items).toEqual(
      published.items,
    );
    expect(setlistCopyFor('rehearsal', { draft: wedding, published: null })).toEqual(wedding);
  });

  it('keeps the kind of moments between rehearsals', () => {
    const copy = setlistCopyFor('rehearsal', {
      draft: { items: [] },
      published: revision(mass.items, 'mass'),
    });

    expect(copy).toEqual({ items: mass.items, momentsType: 'mass' });
  });

  it('drops the kind of moments in the event the rehearsal prepares, whose type says it', () => {
    const fromDraft = setlistCopyFor('wedding', { draft: wedding, published: null });
    const fromPublished = setlistCopyFor('mass', {
      draft: { items: [] },
      published: revision(mass.items, 'mass'),
    });

    expect(fromDraft).toEqual({ items: wedding.items, moments: wedding.moments });
    expect(fromPublished).toEqual({ items: mass.items });
  });

  it('prefers the draft when only it has the moments of the new event', () => {
    const published = revision(mass.items, 'mass');

    expect(setlistCopyFor('wedding', { draft: wedding, published }).items).toEqual(wedding.items);
  });
});

describe('a Gloria song in a mass without the Gloria (BR77)', () => {
  const day = (gloria: boolean) => ({ gloria }) as LiturgicalDay;
  const withGloria = [item('a', { moment: 'gloria' })];

  it('is pointed out only when the day is known and has no Gloria', () => {
    expect(hasLeftoverGloria(withGloria, day(false))).toBe(true);
    expect(hasLeftoverGloria(withGloria, day(true))).toBe(false);
    expect(hasLeftoverGloria(withGloria, null)).toBe(false);
    expect(hasLeftoverGloria([item('a', { moment: 'final' })], day(false))).toBe(false);
  });
});
