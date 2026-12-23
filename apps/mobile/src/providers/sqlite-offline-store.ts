import type { OfflineStore, StoredRevision } from '@missa/sync';
import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

const schema = `
  CREATE TABLE IF NOT EXISTS current_copies (
    event_id TEXT PRIMARY KEY NOT NULL,
    content TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS staged_copies (
    event_id TEXT NOT NULL,
    revision INTEGER NOT NULL,
    content TEXT NOT NULL,
    PRIMARY KEY (event_id, revision)
  );
`;

interface CopyRow {
  readonly content: string;
}

// Somente este adaptador grava o formato versionado desta base.
const revisionOf = (row: CopyRow): StoredRevision => JSON.parse(row.content) as StoredRevision;

export function createSqliteOfflineStore(accountId: string): OfflineStore {
  const filename = `missa-offline-v1-${encodeURIComponent(accountId)}.db`;
  let opened: Promise<SQLiteDatabase> | undefined;

  async function open() {
    const database = await openDatabaseAsync(filename);
    await database.execAsync(schema);
    return database;
  }

  const database = () =>
    (opened ??= open().catch((error: unknown) => {
      opened = undefined;
      throw error;
    }));

  return {
    async stage(copy) {
      await (
        await database()
      ).runAsync(
        'INSERT OR REPLACE INTO staged_copies VALUES (?, ?, ?)',
        copy.manifest.eventId,
        copy.manifest.revision,
        JSON.stringify(copy),
      );
    },
    async commit(eventId, revision) {
      await (
        await database()
      ).withExclusiveTransactionAsync(async (transaction) => {
        await transaction.runAsync(
          `INSERT OR REPLACE INTO current_copies (event_id, content)
           SELECT event_id, content FROM staged_copies
           WHERE event_id = ? AND revision = ? AND content <> ''`,
          eventId,
          revision,
        );
        await transaction.runAsync(
          'DELETE FROM staged_copies WHERE event_id = ? AND revision = ?',
          eventId,
          revision,
        );
      });
    },
    async discard(eventId, revision) {
      await (
        await database()
      ).runAsync(
        'DELETE FROM staged_copies WHERE event_id = ? AND revision = ?',
        eventId,
        revision,
      );
    },
    async read(eventId) {
      const row = await (
        await database()
      ).getFirstAsync<CopyRow>('SELECT content FROM current_copies WHERE event_id = ?', eventId);
      return row?.content ? revisionOf(row) : null;
    },
    async list() {
      const rows = await (
        await database()
      ).getAllAsync<CopyRow>("SELECT content FROM current_copies WHERE content <> ''");
      return rows.map(revisionOf);
    },
    async remove(eventId) {
      const db = await database();
      // O bloqueio precisa sobreviver ao rollback da limpeza e ao reinício sem rede.
      await db.withExclusiveTransactionAsync(async (transaction) => {
        await transaction.runAsync(
          "UPDATE current_copies SET content = '' WHERE event_id = ?",
          eventId,
        );
        await transaction.runAsync(
          "UPDATE staged_copies SET content = '' WHERE event_id = ?",
          eventId,
        );
      });
      await db.withExclusiveTransactionAsync(async (transaction) => {
        await transaction.runAsync(
          "DELETE FROM current_copies WHERE event_id = ? AND content = ''",
          eventId,
        );
        await transaction.runAsync(
          "DELETE FROM staged_copies WHERE event_id = ? AND content = ''",
          eventId,
        );
      });
    },
    async clear() {
      await (
        await database()
      ).withExclusiveTransactionAsync(async (transaction) => {
        await transaction.execAsync('DELETE FROM current_copies; DELETE FROM staged_copies;');
      });
    },
  };
}
