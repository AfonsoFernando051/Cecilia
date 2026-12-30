import { LITURGICAL_MOMENTS, type LiturgicalMoment } from '../liturgy/types';
import { describe, expect, it } from 'vitest';
import {
  checkMomentNames,
  groupByMassMoment,
  groupByMoment,
  momentTitle,
  playedMoments,
  normalizeMomentName,
} from './moments';
import { hasUnpublishedChanges, setlistDraftReducer } from './setlist-draft';
import type { SetlistItem } from './types';

const item = (itemKey: string, momentName: string | null): SetlistItem => ({
  itemKey,
  songId: `song-${itemKey}`,
  songVersionId: `version-${itemKey}`,
  moment: null,
  momentName,
  eventKey: 'G',
});

const shape = (items: readonly SetlistItem[]) =>
  items.map(({ itemKey, momentName }) => `${itemKey}:${momentName}`);

/** Dois momentos, o primeiro com duas músicas. */
const draft = {
  items: [item('a', 'Acolhida'), item('b', 'Acolhida'), item('c', 'Adoração')],
};

describe('normalizeMomentName', () => {
  it('trims the name and collapses the spaces', () => {
    expect(normalizeMomentName('  Noite   de louvor ')).toBe('Noite de louvor');
  });
});

describe('groupByMoment', () => {
  it('groups the songs that follow each other in the same moment', () => {
    expect(
      groupByMoment(draft.items).map((group) => [group.momentName, group.items.length]),
    ).toEqual([
      ['Acolhida', 2],
      ['Adoração', 1],
    ]);
  });
});

describe('momentTitle', () => {
  const names = Object.fromEntries(
    LITURGICAL_MOMENTS.map((moment) => [moment, `nome de ${moment}`]),
  ) as Record<LiturgicalMoment, string>;

  it('shows the free name, the liturgical moment or nothing', () => {
    expect(momentTitle(item('a', 'Adoração'), names)).toBe('Adoração');
    expect(momentTitle({ ...item('a', null), moment: 'entrance' }, names)).toBe('nome de entrance');
    expect(momentTitle(item('a', null), names)).toBeNull();
  });

  it('reads copies saved before free moments existed', () => {
    expect(momentTitle({ moment: 'communion' }, names)).toBe('nome de communion');
  });
});

describe('setlistDraftReducer with free moments', () => {
  it('adds a song after the last one of its moment, keeping the spelling already used', () => {
    const next = setlistDraftReducer(draft, {
      type: 'add-to-named-moment',
      item: item('d', ' acolhida'),
    });

    expect(shape(next.items)).toEqual(['a:Acolhida', 'b:Acolhida', 'd:Acolhida', 'c:Adoração']);
  });

  it('opens a new moment at the end', () => {
    const next = setlistDraftReducer(draft, {
      type: 'add-to-named-moment',
      item: item('d', 'Envio'),
    });

    expect(shape(next.items).at(-1)).toBe('d:Envio');
  });

  it('ignores a song without a moment name', () => {
    const next = setlistDraftReducer(draft, {
      type: 'add-to-named-moment',
      item: item('d', '  '),
    });

    expect(next).toBe(draft);
  });

  it('moves a song only inside its moment', () => {
    const inside = setlistDraftReducer(draft, { type: 'move', itemKey: 'b', offset: -1 });
    const across = setlistDraftReducer(draft, { type: 'move', itemKey: 'b', offset: 1 });

    expect(shape(inside.items)).toEqual(['b:Acolhida', 'a:Acolhida', 'c:Adoração']);
    expect(across).toBe(draft);
  });

  it('moves a whole moment with its songs', () => {
    const next = setlistDraftReducer(draft, {
      type: 'move-moment',
      momentName: 'Adoração',
      offset: -1,
    });

    expect(shape(next.items)).toEqual(['c:Adoração', 'a:Acolhida', 'b:Acolhida']);
  });

  it('keeps the first moment from moving up', () => {
    const next = setlistDraftReducer(draft, {
      type: 'move-moment',
      momentName: 'Acolhida',
      offset: -1,
    });

    expect(next).toBe(draft);
  });

  it('renames every song of a moment', () => {
    const next = setlistDraftReducer(draft, {
      type: 'rename-moment',
      from: 'Acolhida',
      to: ' Chegada ',
    });

    expect(shape(next.items)).toEqual(['a:Chegada', 'b:Chegada', 'c:Adoração']);
  });

  it('allows fixing only the spelling of a name', () => {
    const next = setlistDraftReducer(draft, {
      type: 'rename-moment',
      from: 'Adoração',
      to: 'ADORAÇÃO',
    });

    expect(shape(next.items).at(-1)).toBe('c:ADORAÇÃO');
  });

  it.each(['', 'adoracao'])('refuses to rename a moment to "%s"', (to) => {
    expect(setlistDraftReducer(draft, { type: 'rename-moment', from: 'Acolhida', to })).toBe(draft);
  });

  it('sees a renamed moment as an unpublished change', () => {
    const published = {
      id: 'r1',
      number: 1,
      items: draft.items,
      publishedAt: '2026-12-01T00:00:00.000Z',
      publishedBy: 'u1',
    };
    const renamed = setlistDraftReducer(draft, {
      type: 'rename-moment',
      from: 'Acolhida',
      to: 'Chegada',
    });

    expect(hasUnpublishedChanges(draft, published)).toBe(false);
    expect(hasUnpublishedChanges(renamed, published)).toBe(true);
  });
});

describe('checkMomentNames', () => {
  it.each(['retreat', 'wedding'] as const)(
    'accepts a %s with several songs in each moment',
    (type) => {
      expect(checkMomentNames(type, draft)).toBeNull();
    },
  );

  it.each(['mass', 'rehearsal'] as const)('refuses free moment names in a %s', (type) => {
    expect(checkMomentNames(type, draft)).toBe('moment-name-not-allowed');
  });

  it.each(['retreat', 'wedding'] as const)('refuses liturgical moments in a %s', (type) => {
    const items = [{ ...item('a', null), moment: 'entrance' as const }];

    expect(checkMomentNames(type, { items })).toBe('liturgical-moment-not-allowed');
  });

  it('refuses a moment split in two places', () => {
    const items = [item('a', 'Louvor'), item('b', 'Envio'), item('c', 'louvor')];

    expect(checkMomentNames('retreat', { items })).toBe('split-moment');
  });
});

describe('groupByMassMoment', () => {
  const at = (itemKey: string, moment: LiturgicalMoment | null): SetlistItem => ({
    ...item(itemKey, null),
    moment,
  });
  const shapeOf = (groups: ReturnType<typeof groupByMassMoment>) =>
    groups.map(({ moment, items }) => `${moment}:${items.map((i) => i.itemKey).join(',')}`);

  it('follows the order of the rite and keeps songs without moment at the end', () => {
    const items = [at('a', 'communion'), at('b', null), at('c', 'entrance'), at('d', 'communion')];

    expect(shapeOf(groupByMassMoment(items, []))).toEqual([
      'entrance:c',
      'communion:a,d',
      'null:b',
    ]);
  });

  it('shows the expected moments even without a song', () => {
    const items = [at('a', 'offertory')];

    expect(shapeOf(groupByMassMoment(items, ['entrance', 'offertory']))).toEqual([
      'entrance:',
      'offertory:a',
    ]);
    expect(LITURGICAL_MOMENTS).toContain('entrance');
  });
});

describe('playedMoments', () => {
  const played = (moment: LiturgicalMoment | null, momentName?: string | null) => ({
    moment,
    ...(momentName === undefined ? {} : { momentName }),
  });

  it('gives each named moment the stretch of the setlist it takes', () => {
    const items = [played(null, 'Animação'), played(null, 'animacao'), played(null, 'Envio')];

    expect(playedMoments(items)).toEqual([
      { moment: null, momentName: 'Animação', start: 0, length: 2 },
      { moment: null, momentName: 'Envio', start: 2, length: 1 },
    ]);
  });

  it('separates the moments of the Mass, also in copies kept before the free names', () => {
    const items = [played('entrance'), played('communion'), played('communion'), played(null)];

    expect(playedMoments(items).map(({ start, length }) => [start, length])).toEqual([
      [0, 1],
      [1, 2],
      [3, 1],
    ]);
  });

  it('is a single stretch when the setlist has no moments', () => {
    expect(playedMoments([played(null, null), played(null, null)])).toHaveLength(1);
    expect(playedMoments([])).toEqual([]);
  });
});
