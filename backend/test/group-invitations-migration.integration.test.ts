/** Quem já tinha sido removido antes dos links de grupo (BR13, ADR-047). */
import type { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness';

const MIGRATION = '1796587200000_group-invitation-links';

const membersBefore = async (database: Pool) => {
  await database.query(
    `WITH people AS (
       INSERT INTO users (auth_issuer, auth_subject, display_name, email)
       SELECT 'test', name, name, name || '@example.test'
       FROM unnest(ARRAY['ativa', 'removida', 'excluindo']) AS name
       RETURNING id, display_name
     ), ministry AS (
       INSERT INTO ministries (name, created_by)
       SELECT 'Coro', id FROM people WHERE display_name = 'ativa' RETURNING id
     ), role AS (
       INSERT INTO ministry_roles (ministry_id, name)
       SELECT id, 'Músicos' FROM ministry RETURNING id, ministry_id
     )
     INSERT INTO ministry_members (ministry_id, user_id, role_id, status, awaiting_return)
     SELECT role.ministry_id, people.id, role.id,
            CASE WHEN display_name = 'ativa' THEN 'active' ELSE 'revoked' END,
            display_name = 'excluindo'
     FROM people, role`,
  );
};

describe('the migration to group invitation links', () => {
  let harness: Harness;
  beforeAll(async () => {
    harness = await startHarness({}, { seedBefore: { migration: MIGRATION, seed: membersBefore } });
  }, 30_000);
  afterAll(() => harness?.stop());

  it('counts as gone, from now on, only who had been removed', async () => {
    const { rows } = await harness.database.query<{ name: string; left: boolean }>(
      `SELECT person.display_name AS name, member.left_at IS NOT NULL AS left
       FROM ministry_members member JOIN users person ON person.id = member.user_id
       ORDER BY name`,
    );

    // Quem pediu a exclusão da conta volta sozinho ao ministério se desistir (ADR-022).
    expect(rows).toEqual([
      { name: 'ativa', left: false },
      { name: 'excluindo', left: false },
      { name: 'removida', left: true },
    ]);
  });
});
