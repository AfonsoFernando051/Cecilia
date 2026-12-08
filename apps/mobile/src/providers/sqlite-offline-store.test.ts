import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { copyOf, offlineStoreCases } from '@missa/sync/testing';
import { createSqliteOfflineStore } from './sqlite-offline-store';
import { closeDatabases, databases, useDatabaseDirectory } from '../test/sqlite-mock';

let directory: string;

jest.mock('expo-sqlite', () => jest.requireActual('../test/sqlite-mock'));

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'missa-sqlite-'));
  useDatabaseDirectory(directory);
});

afterEach(() => {
  closeDatabases();
  rmSync(directory, { recursive: true });
});

it.each(offlineStoreCases)('$name', async ({ run }) => {
  await run(async () => createSqliteOfflineStore('account'));
});

it('opens a committed copy after closing and reopening the SQLite file', async () => {
  const first = createSqliteOfflineStore('ana');
  await first.stage(copyOf('e1', 1));
  await first.commit('e1', 1);
  closeDatabases();

  expect(await createSqliteOfflineStore('ana').read('e1')).toEqual(copyOf('e1', 1));
  expect(await createSqliteOfflineStore('bia').read('e1')).toBeNull();
});

it('keeps the last current copy if SQLite rolls back the promotion', async () => {
  const store = createSqliteOfflineStore('ana');
  await store.stage(copyOf('e1', 1));
  await store.commit('e1', 1);
  await store.stage(copyOf('e1', 2));
  const [database] = databases.values();
  if (!database) throw new Error('Expected an open SQLite file');
  database.exec(`
    CREATE TRIGGER reject_promotion BEFORE DELETE ON staged_copies
    BEGIN SELECT RAISE(ABORT, 'simulated disk write failure'); END;
  `);

  await expect(store.commit('e1', 2)).rejects.toThrow('simulated disk write failure');
  expect(await store.read('e1')).toEqual(copyOf('e1', 1));
});
