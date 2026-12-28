import { describe, expect, it } from 'vitest';
import { interfaceMessages as t } from './index';

describe('the public song lists', () => {
  it('count the songs, one or more', () => {
    expect(t.songLists.count(1)).toBe('1 música');
    expect(t.songLists.count(42)).toBe('42 músicas');
  });

  it('name the key and the page', () => {
    expect(t.songLists.key('Am')).toBe('Tom Am');
    expect(t.songLists.page(2, 3)).toBe('Página 2 de 3');
  });

  it('tell a search engine that the sheet needs an account', () => {
    expect(t.songLists.description('Cantos para o Advento')).toMatch(
      /^Cantos para o Advento: .*Com uma conta/,
    );
  });
});
