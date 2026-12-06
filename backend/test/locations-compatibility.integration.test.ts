/** Eventos gravados só com o texto do local continuam visíveis depois da migração. */
import type { MinistryEvent } from '@missa/domain';
import type { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness';

const MIGRATION = '1796464800000_event-locations';
const OLD_TEXTS = ['Salão paroquial', 'SALAO PAROQUIAL', 'Capela São José'];

let api: Harness;
let token: string;
let ministryId = '';

async function insertId(database: Pool, sql: string, values: readonly unknown[]) {
  const { rows } = await database.query<{ id: string }>(sql, [...values]);
  return rows[0]?.id ?? '';
}

async function seedOldEvents(database: Pool) {
  const user = await insertId(
    database,
    `INSERT INTO users (auth_issuer, auth_subject, display_name, email)
     VALUES ('test', 'owner-of-old-events', 'Pessoa', 'owner@example.test') RETURNING id`,
    [],
  );
  ministryId = await insertId(
    database,
    "INSERT INTO ministries (name, created_by) VALUES ('Coro', $1) RETURNING id",
    [user],
  );
  const role = await insertId(
    database,
    "INSERT INTO ministry_roles (ministry_id, name) VALUES ($1, 'Coordenação') RETURNING id",
    [ministryId],
  );
  await database.query(
    "INSERT INTO role_permissions (role_id, capability) VALUES ($1, 'manage_events')",
    [role],
  );
  await database.query(
    'INSERT INTO ministry_members (ministry_id, user_id, role_id) VALUES ($1, $2, $3)',
    [ministryId, user, role],
  );
  for (const [index, location] of OLD_TEXTS.entries()) {
    await database.query(
      `INSERT INTO events
         (ministry_id, type, title, starts_at, timezone, location, created_by, created_at)
       VALUES ($1, 'mass', $2, now() + make_interval(days => $3), 'America/Sao_Paulo', $4, $5,
               now() - make_interval(days => 10 - $3))`,
      [ministryId, `Missa ${index + 1}`, index + 1, location, user],
    );
  }
}

beforeAll(async () => {
  api = await startHarness({}, { seedBefore: { migration: MIGRATION, seed: seedOldEvents } });
  token = await api.signToken('owner-of-old-events');
}, 30_000);

afterAll(async () => {
  await api?.stop();
});

const events = async () =>
  (await (await api.request(`/ministries/${ministryId}/events`, token)).json()) as MinistryEvent[];

describe('events recorded before places existed', () => {
  it('still show the text they had, in the same version', async () => {
    const found = await events();

    expect(found.map((event) => event.location)).toEqual(OLD_TEXTS);
    expect(found.map((event) => event.version)).toEqual([1, 1, 1]);
  });

  it('turn into one suggestion per place, with the oldest spelling', async () => {
    const response = await api.request(`/ministries/${ministryId}/locations`, token);

    const found = (await response.json()) as { name: string }[];
    expect(found.map((location) => location.name)).toEqual(['Capela São José', 'Salão paroquial']);
    const { rows } = await api.database.query('SELECT 1 FROM events WHERE location_id IS NULL');
    expect(rows).toEqual([]);
  });

  it('keep their own text when something else is edited', async () => {
    const [, second] = await events();
    if (!second) throw new Error('Evento ausente');
    const { startsAt, timezone, location } = second;

    const response = await api.request(`/events/${second.id}`, token, {
      method: 'PATCH',
      body: { title: 'Missa remarcada', startsAt, timezone, location },
      headers: { 'if-match': '"1"' },
    });

    expect(await response.json()).toMatchObject({ location: 'SALAO PAROQUIAL', version: 2 });
  });
});
