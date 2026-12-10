/**
 * O adaptador de administração dos apps contra a API de verdade, pelos dois transportes:
 * cookies com CSRF (web) e token (app).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { clientFixtures, peopleOf } from './client-fixtures';
import { startHarness, type Harness } from './harness';

let api: Harness;
const { browser, device } = clientFixtures(() => api);

beforeAll(async () => {
  api = await startHarness();
}, 30_000);

afterAll(async () => {
  await api?.stop();
});

const transports = [
  ['web (cookies)', () => browser().session],
  ['app (token)', () => device().openApp()],
] as const;

describe.each(transports)('platform administration, %s', (_, newSession) => {
  const { somebody } = peopleOf(newSession);

  it('finds an account and grants it the moderation', async () => {
    const admin = await somebody();
    await api.database.query('UPDATE users SET is_admin = true WHERE id = $1', [admin.user.id]);
    const target = await somebody();

    const found = await admin.client.admin.searchUsers({
      query: target.user.email,
      page: 1,
      pageSize: 20,
    });
    const changed = await admin.client.admin.setRole(target.user.id, 'moderator', true);

    expect(found.items.map((user) => user.id)).toEqual([target.user.id]);
    expect(changed.isModerator).toBe(true);
    await expect(target.client.moderation.queue()).resolves.toBeDefined();
  });

  it('is refused to who does not administer', async () => {
    const person = await somebody();

    await expect(
      person.client.admin.searchUsers({ query: '', page: 1, pageSize: 20 }),
    ).rejects.toMatchObject({ kind: 'forbidden' });
  });
});
