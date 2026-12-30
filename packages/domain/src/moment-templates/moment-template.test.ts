import { describe, expect, it } from 'vitest';
import { draftMoments } from '../setlists/moments';
import { setlistDraftReducer } from '../setlists/setlist-draft';
import type { SetlistItem } from '../setlists/types';
import { checkMomentTemplate, TEMPLATE_MOMENTS_MAX, templateTypesOf } from './moment-template';

const template = { name: 'Retiro curto', description: '', moments: ['Acolhida', 'Envio'] };

describe('checkMomentTemplate (BR73)', () => {
  it('tidies the name, the description and the moments', () => {
    expect(
      checkMomentTemplate('retreat', {
        name: '  Retiro   curto ',
        description: '  De um dia. ',
        moments: [' Acolhida', 'Envio   final'],
      }),
    ).toEqual({
      ok: true,
      value: {
        name: 'Retiro curto',
        description: 'De um dia.',
        moments: ['Acolhida', 'Envio final'],
      },
    });
  });

  it.each([
    ['invalid-template-name', { name: '  ' }],
    ['invalid-template-name', { name: 'a'.repeat(61) }],
    ['invalid-template-description', { description: 'a'.repeat(201) }],
    ['invalid-template-moments', { moments: [] }],
    ['invalid-template-moments', { moments: ['Acolhida', ' '] }],
    ['invalid-template-moments', { moments: ['a'.repeat(61)] }],
    [
      'invalid-template-moments',
      { moments: Array.from({ length: TEMPLATE_MOMENTS_MAX + 1 }, (_, n) => `Momento ${n}`) },
    ],
    ['duplicate-template-moment', { moments: ['Adoração', ' ADORACAO '] }],
  ] as const)('refuses with %s', (error, change) => {
    expect(checkMomentTemplate('retreat', { ...template, ...change })).toEqual({
      ok: false,
      error,
    });
  });
});

describe('a template of mass moments (BR73)', () => {
  const check = (moments: string[]) => checkMomentTemplate('mass', { ...template, moments });

  it('keeps them in the order of the rite', () => {
    expect(check(['final', 'entrance'])).toMatchObject({
      ok: true,
      value: { moments: ['entrance', 'final'] },
    });
  });

  it('refuses a moment outside the rite and a repeated one', () => {
    expect(check(['Entrada'])).toEqual({ ok: false, error: 'invalid-template-moments' });
    expect(check(['final', 'final'])).toEqual({ ok: false, error: 'duplicate-template-moment' });
  });
});

describe('templateTypesOf (BR74)', () => {
  it('offers the type of the event, and all of them in a rehearsal', () => {
    expect(templateTypesOf('retreat')).toEqual(['retreat']);
    expect(templateTypesOf('rehearsal')).toEqual(['mass', 'retreat', 'wedding']);
    expect(templateTypesOf('mass')).toEqual([]);
    expect(templateTypesOf('novena')).toEqual([]);
  });
});

describe('applying a template to a draft (BR74)', () => {
  const loose: SetlistItem = {
    itemKey: 'a',
    songId: 'song',
    songVersionId: 'version',
    moment: null,
    momentName: null,
    eventKey: 'G',
  };
  const apply = {
    type: 'apply-moments',
    momentsType: null,
    moments: ['Acolhida', 'Envio'],
  } as const;

  it('opens its moments in order and keeps the songs that had none', () => {
    const next = setlistDraftReducer({ items: [loose] }, apply);

    expect(draftMoments(next).map(({ momentName }) => momentName)).toEqual([
      'Acolhida',
      'Envio',
      null,
    ]);
    expect(next.items).toEqual([loose]);
  });

  it('changes nothing when the setlist already has moments', () => {
    const draft = { items: [], moments: ['Partilha'] };

    expect(setlistDraftReducer(draft, apply)).toBe(draft);
  });
});
