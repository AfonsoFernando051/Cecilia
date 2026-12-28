import { describe, expect, it } from 'vitest';
import { associate, type GroupMember } from './song-group';

const main = (id: string): GroupMember => ({ id, mainId: null });
const versionOf = (id: string, mainId: string): GroupMember => ({ id, mainId });

describe('associate (BR58)', () => {
  it('makes a song a version of a principal one', () => {
    expect(associate([main('a'), main('b')], 'b', { songId: 'a', kind: 'simplified' })).toEqual({
      ok: true,
      value: [{ songId: 'b', main: { id: 'a', kind: 'simplified' } }],
    });
  });

  it('goes to the principal one when the song chosen is itself a version', () => {
    const group = [main('a'), versionOf('b', 'a'), main('c')];

    expect(associate(group, 'c', { songId: 'b', kind: 'complete' })).toEqual({
      ok: true,
      value: [{ songId: 'c', main: { id: 'a', kind: 'complete' } }],
    });
  });

  it('takes along the versions of a principal song that becomes a version', () => {
    const group = [main('a'), main('b'), versionOf('c', 'b')];

    expect(associate(group, 'b', { songId: 'a', kind: 'complete' })).toEqual({
      ok: true,
      value: [
        { songId: 'b', main: { id: 'a', kind: 'complete' } },
        { songId: 'c', main: { id: 'a' } },
      ],
    });
  });

  it('swaps the principal one with one of its versions', () => {
    const group = [main('a'), versionOf('b', 'a'), versionOf('c', 'a')];

    expect(associate(group, 'a', { songId: 'b', kind: 'complete' })).toEqual({
      ok: true,
      value: [
        { songId: 'b', main: null },
        { songId: 'a', main: { id: 'b', kind: 'complete' } },
        { songId: 'c', main: { id: 'b' } },
      ],
    });
  });

  it('makes a version principal again, alone', () => {
    expect(associate([main('a'), versionOf('b', 'a')], 'b', null)).toEqual({
      ok: true,
      value: [{ songId: 'b', main: null }],
    });
  });

  it('refuses a song as a version of itself', () => {
    expect(associate([main('a')], 'a', { songId: 'a', kind: 'riff' })).toEqual({
      ok: false,
      error: 'same-song',
    });
  });
});
