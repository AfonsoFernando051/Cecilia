/**
 * Ministérios gravados quando ainda havia "comunidade" continuam acessíveis, com os
 * vínculos, depois da migração que a tira do produto.
 */
import { createHash } from 'node:crypto';
import type { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness';

const MIGRATION = '1796461200000_ministry-without-community';
const OLD_CODE = 'codigo-de-convite-antigo';
const ALL = ['manage_members', 'manage_events', 'manage_setlists', 'publish_setlists'];

let api: Harness;
let owner: string;
const ids = { ministry: '', event: '' };

async function insert(database: Pool, sql: string, values: readonly unknown[]) {
  const { rows } = await database.query<{ id: string }>(sql, [...values]);
  return rows[0]?.id ?? '';
}

/** O que o servidor gravava antes: ministério com comunidade, papéis, convite e evento. */
async function seedOldRecords(database: Pool) {
  const user = await insert(
    database,
    `INSERT INTO users (auth_issuer, auth_subject, display_name, email)
     VALUES ('test', 'legacy-owner', 'Pessoa antiga', 'legacy-owner@example.test') RETURNING id`,
    [],
  );
  ids.ministry = await insert(
    database,
    `INSERT INTO ministries (name, community, created_by)
     VALUES ('Coro antigo', 'Comunidade antiga', $1) RETURNING id`,
    [user],
  );
  const role = (name: string) =>
    insert(
      database,
      'INSERT INTO ministry_roles (ministry_id, name) VALUES ($1, $2) RETURNING id',
      [ids.ministry, name],
    );
  const coordination = await role('Coordenação');
  const musicians = await role('Músicos');
  await database.query(
    'INSERT INTO role_permissions (role_id, capability) SELECT $1, unnest($2::text[])',
    [coordination, ALL],
  );
  await database.query(
    'INSERT INTO ministry_members (ministry_id, user_id, role_id) VALUES ($1, $2, $3)',
    [ids.ministry, user, coordination],
  );
  await database.query(
    `INSERT INTO invitations (ministry_id, role_id, token_hash, created_by, expires_at)
     VALUES ($1, $2, $3, $4, now() + interval '7 days')`,
    [ids.ministry, musicians, createHash('sha256').update(OLD_CODE).digest('hex'), user],
  );
  ids.event = await insert(
    database,
    `INSERT INTO events (ministry_id, type, title, starts_at, timezone, location, created_by)
     VALUES ($1, 'mass', 'Missa antiga', now() + interval '7 days', 'America/Sao_Paulo',
             'Igreja matriz', $2) RETURNING id`,
    [ids.ministry, user],
  );
  await database.query('INSERT INTO setlists (event_id) VALUES ($1)', [ids.event]);
}

beforeAll(async () => {
  api = await startHarness({}, { seedBefore: { migration: MIGRATION, seed: seedOldRecords } });
  owner = await api.signToken('legacy-owner');
}, 30_000);

afterAll(async () => {
  await api?.stop();
});

const read = async (path: string, token = owner) => {
  const response = await api.request(path, token);
  expect(response.status).toBe(200);
  return response.json();
};

describe('ministries recorded before the community was removed', () => {
  it('are listed and detailed without it, with the same role and permissions', async () => {
    const ministry = { id: ids.ministry, name: 'Coro antigo' };

    expect(await read('/ministries')).toEqual([
      { ministry, roleName: 'Coordenação', memberCount: 1, capabilities: ALL },
    ]);
    expect(await read(`/ministries/${ids.ministry}`)).toMatchObject({
      ministry,
      myCapabilities: ALL,
      invitations: [{ status: 'pending' }],
    });
  });

  it('keep their events, location and setlist', async () => {
    expect(await read(`/ministries/${ids.ministry}/events`)).toMatchObject([
      { id: ids.event, title: 'Missa antiga', location: 'Igreja matriz' },
    ]);
    expect(await read(`/events/${ids.event}/setlist`)).toMatchObject({ draftVersion: 1 });
  });

  it('still accept an invitation issued before', async () => {
    const guest = await api.signToken('guest-of-old-ministry');

    const response = await api.request('/invitations/accept', guest, { body: { code: OLD_CODE } });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ id: ids.ministry, name: 'Coro antigo' });
    expect(await read('/ministries', guest)).toMatchObject([{ memberCount: 2 }]);
  });

  it('have their stored data left in place for a later cleanup', async () => {
    const { rows } = await api.database.query('SELECT community FROM ministries WHERE id = $1', [
      ids.ministry,
    ]);
    expect(rows).toEqual([{ community: 'Comunidade antiga' }]);
    const applied = await api.database.query('SELECT 1 FROM pgmigrations WHERE name = $1', [
      MIGRATION,
    ]);
    expect(applied.rowCount).toBe(1);
  });
});
