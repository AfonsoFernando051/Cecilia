import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { copyOf, offlineStoreCases } from '@missa/sync/testing';
import { createSqliteOfflineStore } from './sqlite-offline-store';

const databases = new Map<string, DatabaseSync>();
let directory: string;

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'missa-sqlite-'));
});

function closeDatabases() {
  for (const database of databases.values()) database.close();
  databases.clear();
}

function mockOpen(name: string) {
  let database = databases.get(name);
  if (!database) {
    database = new DatabaseSync(join(directory, name));
    databases.set(name, database);
  }
  const connection = database;
  const driver = {
    execAsync: async (sql: string) => connection.exec(sql),
    runAsync: async (sql: string, ...args: (string | number)[]) =>
      connection.prepare(sql).run(...args),
    getFirstAsync: async (sql: string, ...args: (string | number)[]) =>
      connection.prepare(sql).get(...args) ?? null,
    getAllAsync: async (sql: string, ...args: (string | number)[]) =>
      connection.prepare(sql).all(...args),
  };
  return {
    ...driver,
    async withExclusiveTransactionAsync(work: (transaction: typeof driver) => Promise<void>) {
      connection.exec('BEGIN');
      try {
        await work(driver);
        connection.exec('COMMIT');
      } catch (error) {
        connection.exec('ROLLBACK');
        throw error;
      }
    },
  };
}

jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: async (name: string) => mockOpen(name),
}));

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
