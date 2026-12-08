/** `expo-sqlite` sobre o SQLite do Node: os mesmos comandos, em arquivos de verdade. */
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export const databases = new Map<string, DatabaseSync>();
let directory: string;

export function useDatabaseDirectory(path: string) {
  directory = path;
}

export function closeDatabases() {
  for (const database of databases.values()) database.close();
  databases.clear();
}

export async function openDatabaseAsync(name: string) {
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
