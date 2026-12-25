import type { UsageReport } from '@missa/api-client';
import { addDays } from '@missa/domain';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness';
import { ministryFixtures } from './ministry-fixtures';
import { recurrenceFixtures, recurringMass } from './recurrence-fixtures';
import { item, setlistFixtures } from './setlist-fixtures';

const TESTER = 'teste@exemplo.test';

let api: Harness;
const { account, ministryWith, createMinistry } = ministryFixtures(() => api);
const { publishedSong, createEvent, save, publish } = setlistFixtures(() => api);
const recurrences = recurrenceFixtures(() => api);

beforeAll(async () => {
  api = await startHarness({ usageExcludedEmails: [TESTER] });
}, 30_000);

afterAll(async () => {
  await api?.stop();
});

async function administrator() {
  const found = await account();
  await api.database.query('UPDATE users SET is_admin = true WHERE id = $1', [found.userId]);
  return found;
}

async function usage(token: string): Promise<UsageReport> {
  const response = await api.request('/admin/usage', token);
  expect(response.status).toBe(200);
  return (await response.json()) as UsageReport;
}

/** Quanto cada número da semana atual e dos totais cresceu com o que foi feito. */
async function growthOf(token: string, act: () => Promise<unknown>) {
  const before = await usage(token);
  await act();
  const after = await usage(token);
  const [was, is] = [before.weeks[0], after.weeks[0]];
  if (!was || !is) throw new Error('Relatório sem a semana atual');
  return {
    accounts: after.accounts - before.accounts,
    ministries: after.ministries - before.ministries,
    signUps: is.signUps - was.signUps,
    firstEvents: is.firstEvents - was.firstEvents,
    eventsCreated: is.eventsCreated - was.eventsCreated,
    setlistsPublished: is.setlistsPublished - was.setlistsPublished,
    activeMinistries: is.activeMinistries - was.activeMinistries,
    invitationsCreated: is.invitationsCreated - was.invitationsCreated,
    ministryEntries: (is.ministryEntries ?? 0) - (was.ministryEntries ?? 0),
  };
}

const nothing = {
  accounts: 0,
  ministries: 0,
  signUps: 0,
  firstEvents: 0,
  eventsCreated: 0,
  setlistsPublished: 0,
  activeMinistries: 0,
  invitationsCreated: 0,
  ministryEntries: 0,
};

/** Uma coordenação e quem entrou pelo convite dela, um evento e o repertório publicado. */
async function aMinistryAtWork() {
  const { songId, versionId } = await publishedSong();
  const { admin, guest, ministry } = await ministryWith('Músicos');
  const event = await createEvent(admin.token, ministry.id);
  expect((await save(admin.token, event.id, 1, [item({ songId, versionId }, 'a')])).ok).toBe(true);
  expect((await publish(admin.token, event.id)).ok).toBe(true);
  return { admin, guest, ministry, event };
}

describe('GET /admin/usage (BR57)', () => {
  it('is refused to who does not administer the platform, moderators included', async () => {
    const person = await account();
    await api.database.query('UPDATE users SET is_moderator = true WHERE id = $1', [person.userId]);

    expect((await api.request('/admin/usage', person.token)).status).toBe(403);
    expect((await api.request('/admin/usage')).status).toBe(401);
  });

  it('counts what a ministry did this week', async () => {
    const { token } = await administrator();

    expect(await growthOf(token, aMinistryAtWork)).toEqual({
      ...nothing,
      // A coordenação, a convidada e quem enviou a música; quem moderou é da equipe.
      accounts: 3,
      signUps: 3,
      ministries: 1,
      firstEvents: 1,
      eventsCreated: 1,
      setlistsPublished: 1,
      activeMinistries: 1,
      invitationsCreated: 1,
      // Só a convidada: quem cria o ministério não "entra" nele.
      ministryEntries: 1,
    });
  });

  it('carries no name, title, place, song or identifier', async () => {
    const { token } = await administrator();
    const { admin, ministry, event } = await aMinistryAtWork();

    const text = JSON.stringify(await usage(token));

    for (const secret of [admin.userId, ministry.id, ministry.name, event.id, event.title]) {
      expect(text).not.toContain(secret);
    }
  });

  it('counts a repetition as one event, not one for each date', async () => {
    const { token } = await administrator();
    const person = await account();
    const ministry = await createMinistry(person.token);
    const startsOn = addDays(new Date().toISOString().slice(0, 10), 1);

    const growth = await growthOf(token, async () => {
      const { recurrence } = await recurrences.created(
        person.token,
        ministry.id,
        recurringMass({
          startsOn,
          pattern: { frequency: 'daily', interval: 7 },
          end: { kind: 'never' },
        }),
      );
      const dates = await recurrences.occurrencesOf(person.token, ministry.id, recurrence.id);
      expect(dates.length).toBeGreaterThan(5);
    });

    expect(growth).toEqual({ ...nothing, firstEvents: 1, eventsCreated: 1 });
  });

  it('ignores the team, by role, and the test accounts, by the configured e-mail', async () => {
    const { token } = await administrator();
    const tester = await account();
    await api.database.query('UPDATE users SET email = $2 WHERE id = $1', [
      tester.userId,
      TESTER.toUpperCase(),
    ]);
    const team = await administrator();

    const growth = await growthOf(token, async () => {
      for (const person of [tester, team]) {
        const ministry = await createMinistry(person.token);
        await createEvent(person.token, ministry.id);
      }
    });

    expect(growth).toEqual(nothing);
  });

  it('drops from the total the account that asked to be deleted', async () => {
    const { token } = await administrator();
    const person = await account();

    const growth = await growthOf(token, () =>
      api.database.query(
        `INSERT INTO account_deletions (user_id, purge_after) VALUES ($1, now() + interval '15 days')`,
        [person.userId],
      ),
    );

    expect(growth).toEqual({ ...nothing, accounts: -1, signUps: -1 });
  });
});

describe('the dates of what already existed', () => {
  it('takes the first session as the sign-up, and leaves old entries without a date', async () => {
    const old = await startHarness(
      {},
      {
        seedBefore: {
          migration: '1796594400000',
          seed: async (database) => {
            await database.query(`
              INSERT INTO users (id, auth_issuer, auth_subject, email, display_name) VALUES
                ('00000000-0000-4000-8000-000000000001', 'local', 'a', 'a@x.test', 'A'),
                ('00000000-0000-4000-8000-000000000002', 'local', 'b', 'b@x.test', 'B');
              INSERT INTO auth_sessions (user_id, created_at, expires_at) VALUES
                ('00000000-0000-4000-8000-000000000001', '2026-12-11T10:00:00Z', '2027-01-11'),
                ('00000000-0000-4000-8000-000000000001', '2026-12-10T10:00:00Z', '2027-01-10');
              INSERT INTO ministries (id, name, created_by)
                VALUES ('00000000-0000-4000-8000-000000000003', 'Coro', '00000000-0000-4000-8000-000000000001');
              INSERT INTO ministry_roles (id, ministry_id, name)
                VALUES ('00000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-000000000003', 'Músico');
              INSERT INTO ministry_members (ministry_id, user_id, role_id)
                VALUES ('00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000004');`);
          },
        },
      },
    );
    try {
      const { rows: users } = await old.database.query<{ created_at: Date | null }>(
        'SELECT created_at FROM users ORDER BY id',
      );
      const { rows: members } = await old.database.query('SELECT joined_at FROM ministry_members');

      expect(users.map((user) => user.created_at?.toISOString() ?? null)).toEqual([
        '2026-12-10T10:00:00.000Z',
        null,
      ]);
      expect(members).toEqual([{ joined_at: null }]);
    } finally {
      await old.stop();
    }
  }, 30_000);
});
