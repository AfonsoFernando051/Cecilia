import type { Page } from '@missa/api-client';
import type { User } from '@missa/domain';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness';
import { errorMessage, ministryFixtures } from './ministry-fixtures';

let api: Harness;
const { account } = ministryFixtures(() => api);

beforeAll(async () => {
  api = await startHarness();
}, 30_000);

afterAll(async () => {
  await api?.stop();
});

// Cada teste decide quem administra, sem depender dos anteriores.
beforeEach(async () => {
  await api.database.query('UPDATE users SET is_admin = false, is_moderator = false');
});

async function named(displayName: string) {
  const found = await account();
  await api.database.query('UPDATE users SET display_name = $2 WHERE id = $1', [
    found.userId,
    displayName,
  ]);
  return found;
}

async function administrator(name = 'Administração') {
  const found = await named(name);
  await api.database.query('UPDATE users SET is_admin = true WHERE id = $1', [found.userId]);
  return found;
}

const search = (token: string, query: string, page = 1, pageSize = 20) =>
  api.request('/admin/users/search', token, { body: { query, page, pageSize } });

const found = async (token: string, query: string, page?: number, pageSize?: number) => {
  const response = await search(token, query, page, pageSize);
  expect(response.status).toBe(200);
  return (await response.json()) as Page<User>;
};

const setRole = (token: string, userId: string, role: string, granted: boolean) =>
  api.request(`/admin/users/${userId}/roles/${role}`, token, {
    method: 'PUT',
    body: { granted },
  });

const changesOf = async (userId: string) =>
  (
    await api.database.query(
      `SELECT actor_id AS "actorId", role, granted FROM platform_role_changes
       WHERE target_id = $1 ORDER BY changed_at`,
      [userId],
    )
  ).rows;

describe('who may manage roles', () => {
  it('refuses people who are not platform administrators, moderators included', async () => {
    const person = await account();
    await api.database.query('UPDATE users SET is_moderator = true WHERE id = $1', [person.userId]);

    expect((await search(person.token, '')).status).toBe(403);
    expect((await setRole(person.token, person.userId, 'admin', true)).status).toBe(403);
    expect((await search('', '')).status).toBe(401);
  });
});

describe('searching accounts', () => {
  it('finds by name or e-mail without minding case or accents', async () => {
    const admin = await administrator();
    const target = await named('João Evangelista');

    for (const query of ['joao evang', 'JOÃO', 'Evangelista']) {
      const result = await found(admin.token, query);
      expect(result.items.map((user) => user.id)).toContain(target.userId);
    }
    const { rows } = await api.database.query<{ email: string }>(
      'SELECT email FROM users WHERE id = $1',
      [target.userId],
    );
    const email = rows[0]?.email ?? '';
    const byEmail = await found(admin.token, email.toUpperCase());
    expect(byEmail.items).toEqual([
      {
        id: target.userId,
        displayName: 'João Evangelista',
        email,
        isModerator: false,
        isAdmin: false,
      },
    ]);
  });

  it('treats wildcards as plain text', async () => {
    const admin = await administrator();

    expect((await found(admin.token, '%')).items).toEqual([]);
  });

  it('lists who has a role first and pages the rest', async () => {
    const admin = await administrator('Zélia Paginada');
    await named('Ana Paginada');
    await named('Bruno Paginada');

    const first = await found(admin.token, 'paginada', 1, 2);
    const second = await found(admin.token, 'paginada', 2, 2);

    expect(first.items.map((user) => user.displayName)).toEqual(['Zélia Paginada', 'Ana Paginada']);
    expect(second.items.map((user) => user.displayName)).toEqual(['Bruno Paginada']);
    expect(second).toMatchObject({ page: 2, pageSize: 2, total: 3 });
  });

  it('hides accounts waiting to be deleted or already erased', async () => {
    const admin = await administrator();
    const leaving = await named('Conta Saindo');
    const erased = await named('Conta Apagada');
    await api.database.query(
      `INSERT INTO account_deletions (user_id, purge_after) VALUES ($1, now() + interval '1 day')`,
      [leaving.userId],
    );
    await api.database.query(`UPDATE users SET auth_issuer = 'deleted' WHERE id = $1`, [
      erased.userId,
    ]);

    expect((await found(admin.token, 'conta saindo')).total).toBe(0);
    expect((await found(admin.token, 'conta apagada')).total).toBe(0);
    expect((await setRole(admin.token, leaving.userId, 'moderator', true)).status).toBe(404);
    expect((await setRole(admin.token, erased.userId, 'moderator', true)).status).toBe(404);
  });

  it.each([
    { query: '', page: 0, pageSize: 20 },
    { query: '', page: 1, pageSize: 51 },
    { query: 'a'.repeat(201), page: 1, pageSize: 20 },
  ])('rejects an out of range search %#', async (body) => {
    const admin = await administrator();

    const response = await api.request('/admin/users/search', admin.token, { body });

    expect(response.status).toBe(400);
  });
});

describe('granting and removing roles', () => {
  it('opens and closes the moderation at once', async () => {
    const admin = await administrator();
    const person = await account();
    const queue = () => api.request('/moderation/queue', person.token);
    expect((await queue()).status).toBe(403);

    const granted = await setRole(admin.token, person.userId, 'moderator', true);
    expect(granted.status).toBe(200);
    expect(await granted.json()).toMatchObject({ id: person.userId, isModerator: true });
    expect((await queue()).status).toBe(200);

    expect((await setRole(admin.token, person.userId, 'moderator', false)).status).toBe(200);
    expect((await queue()).status).toBe(403);
    expect(await changesOf(person.userId)).toEqual([
      { actorId: admin.userId, role: 'moderator', granted: true },
      { actorId: admin.userId, role: 'moderator', granted: false },
    ]);
  });

  it('lets a new administrator manage roles, and says so in the session', async () => {
    const admin = await administrator();
    const person = await account();

    expect((await setRole(admin.token, person.userId, 'admin', true)).status).toBe(200);

    expect(await (await api.request('/me', person.token)).json()).toMatchObject({ isAdmin: true });
    expect((await search(person.token, '')).status).toBe(200);
  });

  it('keeps at least one administrator', async () => {
    const admin = await administrator();

    const response = await setRole(admin.token, admin.userId, 'admin', false);

    expect(response.status).toBe(409);
    expect(await errorMessage(response)).toBe('last_platform_administrator');
    expect(await changesOf(admin.userId)).toEqual([]);
  });

  it('keeps one when two administrators remove each other at the same time', async () => {
    const first = await administrator();
    const second = await administrator();

    const statuses = await Promise.all([
      setRole(first.token, second.userId, 'admin', false),
      setRole(second.token, first.userId, 'admin', false),
    ]).then((responses) => responses.map((response) => response.status).sort());

    expect(statuses).toEqual([200, 403]);
    const { rows } = await api.database.query('SELECT 1 FROM users WHERE is_admin');
    expect(rows).toHaveLength(1);
  });

  it('answers what it does not know', async () => {
    const admin = await administrator();
    const unknown = '00000000-0000-4000-8000-000000000000';

    expect((await setRole(admin.token, unknown, 'moderator', true)).status).toBe(404);
    expect((await setRole(admin.token, admin.userId, 'owner', true)).status).toBe(400);
    expect((await setRole(admin.token, 'not-an-id', 'admin', true)).status).toBe(400);
  });
});
