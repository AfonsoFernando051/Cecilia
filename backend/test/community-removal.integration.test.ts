/** Remoção da coluna `ministries.community` (DEM-032): só depois de exportados os valores. */
import type { Pool } from 'pg';
import { describe, expect, it } from 'vitest';
import { startHarness } from './harness';

const MIGRATION = '1796475600000_drop-ministry-community';

const ministryWith = (community: string) => async (database: Pool) => {
  await database.query(
    `WITH owner AS (
       INSERT INTO users (auth_issuer, auth_subject, display_name, email)
       VALUES ('test', 'owner', 'Pessoa teste', 'owner@example.test') RETURNING id
     )
     INSERT INTO ministries (name, community, created_by) SELECT 'Coro', $1, id FROM owner`,
    [community],
  );
};

const startWith = (community: string) =>
  startHarness({}, { seedBefore: { migration: MIGRATION, seed: ministryWith(community) } });

describe('removing the community column', () => {
  it('stops while a ministry still has a value, so nothing is lost', async () => {
    await expect(startWith('Comunidade antiga')).rejects.toThrow(/DEM-032/);
  }, 30_000);

  it('removes it, keeping the ministries, when there is no value left', async () => {
    const api = await startWith('');
    try {
      const column = await api.database.query(
        `SELECT 1 FROM information_schema.columns
         WHERE table_schema = current_schema() AND table_name = 'ministries'
           AND column_name = 'community'`,
      );
      const ministries = await api.database.query('SELECT name FROM ministries');

      expect(column.rowCount).toBe(0);
      expect(ministries.rows).toEqual([{ name: 'Coro' }]);
    } finally {
      await api.stop();
    }
  }, 30_000);
});
