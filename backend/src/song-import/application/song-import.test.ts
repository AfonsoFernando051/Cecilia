import type { CatalogSong, User } from '@missa/domain';
import { describe, expect, it } from 'vitest';
import { RecordingTransactions } from '../../kernel/application/fakes';
import { SongImport, type ImportedSong } from './song-import';

const admin = { id: 'u1', isAdmin: true, isModerator: false } as User;
const song: ImportedSong = { title: 'Canção Um', artists: ['Autor A'] };
const known = (status: CatalogSong['status']) =>
  ({ id: 's0', title: 'CANCAO UM', artist: 'Autor A', status }) as CatalogSong;

function setup(existing: CatalogSong[] = [], approve = async () => {}) {
  const calls: string[] = [];
  const transactions = new RecordingTransactions();
  const imports = new SongImport({
    transactions,
    catalog: {
      lock: async () => void calls.push('lock'),
      withTitleLike: async () => existing,
      submit: async ({ userId }, { title }) => {
        calls.push(`submit ${title} by ${userId}`);
        return { songId: 's1', versionId: 'v1' };
      },
    },
    approval: {
      approve: async ({ id }, versionId) => {
        calls.push(`approve ${versionId} by ${id}`);
        await approve();
      },
    },
  });
  return { imports, calls, transactions };
}

describe('SongImport', () => {
  it('sends and approves only what it sent, in the same transaction', async () => {
    const { imports, calls, transactions } = setup();

    expect(await imports.import(admin, { song, publish: true })).toEqual({
      songId: 's1',
      status: 'published',
    });
    expect(calls).toEqual(['lock', 'submit Canção Um by u1', 'approve v1 by u1']);
    expect(transactions).toMatchObject({ opened: 1, committed: 1 });
  });

  it('leaves the song in the queue when it is not to be published', async () => {
    const { imports, calls } = setup();

    expect(await imports.import(admin, { song, publish: false })).toEqual({
      songId: 's1',
      status: 'pending',
    });
    expect(calls).not.toContain('approve v1 by u1');
  });

  it.each([
    ['published', 'song-already-published'],
    ['pending', 'song-already-queued'],
  ] as const)('refuses a song that is already %s', async (status, code) => {
    const { imports, calls } = setup([known(status)]);

    await expect(imports.import(admin, { song, publish: true })).rejects.toMatchObject({
      kind: 'conflict',
      code,
    });
    expect(calls).toEqual(['lock']);
  });

  it('accepts the simplified version of a song that exists', async () => {
    const { imports } = setup([known('published')]);
    const simplified = { ...song, versionOf: { songId: 's0', kind: 'simplified' as const } };
    expect((await imports.import(admin, { song: simplified, publish: true })).status).toBe(
      'published',
    );
  });

  it('undoes the sending when the approval fails', async () => {
    const { imports, transactions } = setup([], () => Promise.reject(new Error('down')));
    await expect(imports.import(admin, { song, publish: true })).rejects.toThrow('down');
    expect(transactions.rolledBack).toBe(1);
  });
});
