import { describe, expect, it } from 'vitest';
import { isSameSheet, isSameTitle } from './same-sheet';

const known = { title: 'Canção da Paz', artist: 'Autor A / Grupo B' };
const draft = { title: 'cancao da  paz', artists: ['grupo b', 'Autor A', ''] };
const main = { id: 's1', title: 'Canção da Paz', artist: 'Autor A / Grupo B' };

describe('isSameSheet', () => {
  it('ignores accents, case, spaces and the order of the artists', () => {
    expect(isSameSheet(known, draft)).toBe(true);
  });

  it('is another sheet when an artist or the title differs', () => {
    expect(isSameSheet(known, { ...draft, artists: ['Autor A'] })).toBe(false);
    expect(isSameSheet(known, { ...draft, title: 'Canção' })).toBe(false);
  });

  it('tells a simplified version from the complete one', () => {
    const simplified = { ...draft, versionOf: { main, kind: 'simplified' as const } };
    expect(isSameSheet(known, simplified)).toBe(false);
    expect(isSameSheet({ ...known, versionOf: { main, kind: 'simplified' } }, simplified)).toBe(
      true,
    );
  });
});

describe('isSameTitle', () => {
  it('compares only the titles', () => {
    expect(isSameTitle(known, 'CANÇÃO DA PAZ')).toBe(true);
    expect(isSameTitle(known, 'Canção')).toBe(false);
  });
});
