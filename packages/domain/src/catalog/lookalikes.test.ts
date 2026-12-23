import { describe, expect, it } from 'vitest';
import { findLookalikes } from './lookalikes';

const song = (id: string, title: string, artist: string) => ({ id, title, artist });

describe('findLookalikes', () => {
  it('finds nothing in a list of different titles', () => {
    const found = findLookalikes([
      song('a', 'Canção Fictícia', 'Autor Um'),
      song('b', 'Outra Canção', 'Autor Um'),
    ]);

    expect(found.get('a')).toEqual({ titleShared: false, twins: ['a'] });
    expect(found.get('b')).toEqual({ titleShared: false, twins: ['b'] });
  });

  it('marks a title shared by different artists, without making them twins', () => {
    const found = findLookalikes([
      song('a', 'Canção Fictícia', 'Autor Um'),
      song('b', 'Canção Fictícia', 'Autor Dois'),
    ]);

    expect(found.get('a')).toEqual({ titleShared: true, twins: ['a'] });
    expect(found.get('b')).toEqual({ titleShared: true, twins: ['b'] });
  });

  it('groups the songs with the same title and artist, in the order of the list', () => {
    const found = findLookalikes([
      song('a', 'Canção Fictícia', 'Autor Um'),
      song('b', 'Outra Canção', 'Autor Um'),
      song('c', 'Canção Fictícia', 'Autor Um'),
    ]);

    expect(found.get('a')).toEqual({ titleShared: true, twins: ['a', 'c'] });
    expect(found.get('c')).toEqual({ titleShared: true, twins: ['a', 'c'] });
    expect(found.get('b')).toEqual({ titleShared: false, twins: ['b'] });
  });

  it('ignores case, accents and repeated spaces, as the search does', () => {
    const found = findLookalikes([
      song('a', 'Canção  Fictícia', 'Autor Ú'),
      song('b', 'cancao ficticia ', 'autor  u'),
    ]);

    expect(found.get('a')?.twins).toEqual(['a', 'b']);
  });
});
