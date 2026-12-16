import { generateKeyPairSync, randomUUID } from 'node:crypto';
import { DEFAULT_NOTIFICATION_PREFERENCES } from '@missa/domain';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PostgresDeliveryLog } from '../src/notifications/infrastructure/postgres-delivery-log';
import { PostgresPushSubscriptions } from '../src/notifications/infrastructure/postgres-push-subscriptions';
import { PostgresReminderCandidates } from '../src/notifications/infrastructure/postgres-reminder-candidates';
import { startHarness, type Harness } from './harness';
import { errorMessage, ministryFixtures } from './ministry-fixtures';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const HORIZON_MS = 8 * DAY_MS;

/** Uma chave RSA descartável: o canal do Android fica ligado, sem nada sair para o Google. */
const fcm = {
  projectId: 'cecilia-teste',
  clientEmail: 'push@cecilia-teste.iam.gserviceaccount.com',
  privateKey: generateKeyPairSync('rsa', {
    modulusLength: 2048,
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    publicKeyEncoding: { type: 'spki', format: 'pem' },
  }).privateKey,
};

const sessionOf = (token: string) => {
  const payload = token.split('.')[1] ?? '';
  return (JSON.parse(Buffer.from(payload, 'base64url').toString()) as { sid: string }).sid;
};

describe('notification preferences and devices, without a push service', () => {
  let harness: Harness;
  const fixtures = ministryFixtures(() => harness);
  beforeAll(async () => (harness = await startHarness()));
  afterAll(() => harness.stop());

  it('gives the defaults until the person changes them, for the whole account', async () => {
    const { token } = await fixtures.account();
    const chosen = {
      setlist: { enabled: true, leadDays: 7, repeatHours: null },
      start: { enabled: false, leadMinutes: 1440 },
    };

    const before = await harness.request('/me/notification-preferences', token);
    expect(before.status).toBe(200);
    expect(before.headers.get('cache-control')).toBe('no-store');
    expect(await before.json()).toEqual(DEFAULT_NOTIFICATION_PREFERENCES);

    const changed = await harness.request('/me/notification-preferences', token, {
      method: 'PUT',
      body: chosen,
    });
    expect(changed.status).toBe(200);
    expect(await changed.json()).toEqual(chosen);
    const after = await harness.request('/me/notification-preferences', token);
    expect(await after.json()).toEqual(chosen);
  });

  it.each([
    ['a lead outside the options', { leadDays: 4 }],
    ['a repetition outside the options', { repeatHours: 6 }],
  ])('refuses %s', async (_case, change) => {
    const { token } = await fixtures.account();
    const response = await harness.request('/me/notification-preferences', token, {
      method: 'PUT',
      body: {
        ...DEFAULT_NOTIFICATION_PREFERENCES,
        setlist: { ...DEFAULT_NOTIFICATION_PREFERENCES.setlist, ...change },
      },
    });

    expect(response.status).toBe(400);
  });

  it('requires a session', async () => {
    expect((await harness.request('/me/notification-preferences')).status).toBe(401);
    expect((await harness.request('/push/config')).status).toBe(401);
  });

  it('turns the channel off and refuses to activate a device', async () => {
    const { token } = await fixtures.account();

    expect(await (await harness.request('/push/config', token)).json()).toEqual({ channels: [] });
    const refused = await harness.request('/push/subscriptions', token, {
      body: { platform: 'android', token: 'fcm-token' },
    });
    expect(refused.status).toBe(503);
    expect(await errorMessage(refused)).toBe('push-unavailable');
  });
});

describe('push reminders on Android', () => {
  let harness: Harness;
  const fixtures = ministryFixtures(() => harness);
  beforeAll(async () => (harness = await startHarness({ push: { fcm } })));
  afterAll(() => harness.stop());

  const subscribe = (token: string, device: string) =>
    harness.request('/push/subscriptions', token, {
      body: { platform: 'android', token: device },
    });

  const devicesOf = async (userId: string) => {
    const { rows } = await harness.database.query<{ token: string; sessionId: string }>(
      `SELECT token, session_id AS "sessionId" FROM push_subscriptions WHERE user_id = $1
       ORDER BY token`,
      [userId],
    );
    return rows;
  };

  it('ties the device to the session that activated it', async () => {
    const { token, userId } = await fixtures.account();

    expect(await (await harness.request('/push/config', token)).json()).toEqual({
      channels: ['android'],
    });
    expect((await subscribe(token, `device-${userId}`)).status).toBe(204);

    expect(await devicesOf(userId)).toEqual([
      { token: `device-${userId}`, sessionId: sessionOf(token) },
    ]);
  });

  it('keeps one device per session and moves a device to its newest session', async () => {
    const { token, userId } = await fixtures.account();
    const device = `device-${randomUUID()}`;
    await subscribe(token, 'old-token');
    await subscribe(token, device);
    expect(await devicesOf(userId)).toEqual([{ token: device, sessionId: sessionOf(token) }]);

    // A mesma pessoa entra de novo no mesmo aparelho, ou outra conta entra nele.
    const other = await fixtures.account();
    expect((await subscribe(other.token, device)).status).toBe(204);

    expect(await devicesOf(userId)).toEqual([]);
    expect(await devicesOf(other.userId)).toEqual([
      { token: device, sessionId: sessionOf(other.token) },
    ]);
  });

  it('tells the app whether this session has a device, which a new session does not', async () => {
    const { token } = await fixtures.account();
    const current = async (sessionToken: string) =>
      (await harness.request('/push/subscriptions/current', sessionToken)).json();

    expect(await current(token)).toEqual({ active: false });
    await subscribe(token, `device-${randomUUID()}`);
    expect(await current(token)).toEqual({ active: true });
    const response = await harness.request('/push/subscriptions/current', token);
    expect(response.headers.get('cache-control')).toBe('no-store');
  });

  it('turns off the device of the current session only', async () => {
    const { token, userId } = await fixtures.account();
    await subscribe(token, `device-${randomUUID()}`);

    const response = await harness.request('/push/subscriptions/current', token, {
      method: 'DELETE',
    });

    expect(response.status).toBe(204);
    expect(await devicesOf(userId)).toEqual([]);
  });

  it('forgets the devices of ended sessions', async () => {
    const ended = await fixtures.account();
    const active = await fixtures.account();
    await subscribe(ended.token, `device-${randomUUID()}`);
    await subscribe(active.token, `device-${randomUUID()}`);
    await harness.database.query(
      `UPDATE auth_sessions SET revoked_at = now(), revoked_reason = 'logout' WHERE id = $1`,
      [sessionOf(ended.token)],
    );

    await harness.get(PostgresPushSubscriptions).removeOfEndedSessions();

    expect(await devicesOf(ended.userId)).toEqual([]);
    expect(await devicesOf(active.userId)).toHaveLength(1);
  });

  it('records each reminder once, even when two rounds claim it', async () => {
    const { token, userId } = await fixtures.account();
    const ministry = await fixtures.createMinistry(token);
    const eventId = await insertEvent(ministry.id, userId, { startsInMs: DAY_MS });
    const delivery = { userId, eventId, kind: 'setlist' as const, dueAt: new Date() };
    const log = harness.get(PostgresDeliveryLog);

    const claims = await Promise.all([log.claim(delivery), log.claim(delivery)]);

    expect(claims.sort()).toEqual([false, true]);
  });

  async function insertEvent(
    ministryId: string,
    createdBy: string,
    options: {
      startsInMs: number;
      status?: 'scheduled' | 'cancelled';
      finished?: boolean;
      seriesId?: string;
      title?: string;
    },
  ) {
    const { rows } = await harness.database.query<{ id: string }>(
      `INSERT INTO events (ministry_id, type, title, starts_at, timezone, location, status,
                           created_by, created_at, finished_at, series_id)
       VALUES ($1, 'mass', $2, now() + $3 * interval '1 millisecond', 'America/Sao_Paulo',
               'Matriz', $4, $5, now() - interval '30 days',
               CASE WHEN $6 THEN now() END, $7)
       RETURNING id`,
      [
        ministryId,
        options.title ?? 'Missa das 17h',
        options.startsInMs,
        options.status ?? 'scheduled',
        createdBy,
        options.finished ?? false,
        options.seriesId ?? null,
      ],
    );
    const id = rows[0]?.id;
    if (!id) throw new Error('Evento não gravado');
    return id;
  }

  async function publish(eventId: string, userId: string) {
    await harness.database.query('INSERT INTO setlists (event_id) VALUES ($1)', [eventId]);
    await harness.database.query(
      `INSERT INTO setlist_revisions (id, event_id, number, published_by, published_at,
                                      idempotency_key)
       VALUES ($1, $2, 1, $3, now(), $4)`,
      [randomUUID(), eventId, userId, randomUUID()],
    );
  }

  it('lists each active member with a device, for the open events that start soon', async () => {
    const { admin, guest, ministry } = await fixtures.ministryWith('Músicos');
    const outsider = await fixtures.account();
    await subscribe(admin.token, `device-${randomUUID()}`);
    await subscribe(outsider.token, `device-${randomUUID()}`);
    await harness.request('/me/notification-preferences', admin.token, {
      method: 'PUT',
      body: { ...DEFAULT_NOTIFICATION_PREFERENCES, start: { enabled: true, leadMinutes: 15 } },
    });
    const soon = await insertEvent(ministry.id, admin.userId, {
      startsInMs: DAY_MS,
      title: 'Missa de domingo',
    });
    await insertEvent(ministry.id, admin.userId, { startsInMs: DAY_MS, status: 'cancelled' });
    await insertEvent(ministry.id, admin.userId, { startsInMs: -HOUR_MS });
    await insertEvent(ministry.id, admin.userId, { startsInMs: HOUR_MS, finished: true });
    await insertEvent(ministry.id, admin.userId, { startsInMs: 9 * DAY_MS });
    await harness.database.query(
      `INSERT INTO notification_deliveries (user_id, event_id, kind, due_at)
       VALUES ($1, $2, 'setlist', '2026-12-16T20:00:00Z')`,
      [admin.userId, soon],
    );

    const round = await harness.get(PostgresReminderCandidates).due(HORIZON_MS);
    const ofMinistry = round.recipients.filter(({ eventId }) => eventId === soon);

    // O convidado não ativou nenhum aparelho; quem é de fora não é membro.
    expect(ofMinistry).toEqual([
      expect.objectContaining({
        eventId: soon,
        title: 'Missa de domingo',
        timezone: 'America/Sao_Paulo',
        setlistPublished: false,
        userId: admin.userId,
        preferences: {
          ...DEFAULT_NOTIFICATION_PREFERENCES,
          start: { enabled: true, leadMinutes: 15 },
        },
        devices: [expect.objectContaining({ platform: 'android' })],
        delivered: [{ kind: 'setlist', dueAt: new Date('2026-12-16T20:00:00Z') }],
      }),
    ]);
    expect(round.recipients.every(({ userId }) => userId !== guest.userId)).toBe(true);
    expect(round.recipients.every(({ userId }) => userId !== outsider.userId)).toBe(true);
    expect(round.recipients.filter(({ userId }) => userId === admin.userId)).toHaveLength(1);
    expect(Math.abs(round.now.getTime() - Date.now())).toBeLessThan(60_000);
  });

  it('stops listing a member whose membership was revoked', async () => {
    const { admin, guest, ministry, guestMemberId } = await fixtures.ministryWith('Músicos');
    await subscribe(guest.token, `device-${randomUUID()}`);
    const eventId = await insertEvent(ministry.id, admin.userId, { startsInMs: DAY_MS });
    await harness.database.query(`UPDATE ministry_members SET status = 'revoked' WHERE id = $1`, [
      guestMemberId,
    ]);

    const { recipients } = await harness.get(PostgresReminderCandidates).due(HORIZON_MS);

    expect(recipients.filter((recipient) => recipient.eventId === eventId)).toEqual([]);
  });

  it('leaves out the device of a session that ended before the cleanup', async () => {
    const { token, userId } = await fixtures.account();
    const ministry = await fixtures.createMinistry(token);
    await subscribe(token, `device-${randomUUID()}`);
    const eventId = await insertEvent(ministry.id, userId, { startsInMs: DAY_MS });
    await harness.database.query(
      `UPDATE auth_sessions SET revoked_at = now(), revoked_reason = 'logout' WHERE id = $1`,
      [sessionOf(token)],
    );

    const { recipients } = await harness.get(PostgresReminderCandidates).due(HORIZON_MS);

    expect(recipients.filter((recipient) => recipient.eventId === eventId)).toEqual([]);
  });

  it('counts a revision published on the first date for every date of the event', async () => {
    const { token, userId } = await fixtures.account();
    const ministry = await fixtures.createMinistry(token);
    await subscribe(token, `device-${randomUUID()}`);
    const first = await insertEvent(ministry.id, userId, { startsInMs: DAY_MS });
    const second = await insertEvent(ministry.id, userId, {
      startsInMs: 2 * DAY_MS,
      seriesId: first,
    });
    await publish(first, userId);

    const { recipients } = await harness.get(PostgresReminderCandidates).due(HORIZON_MS);

    expect(
      recipients
        .filter(({ eventId }) => eventId === first || eventId === second)
        .map(({ setlistPublished }) => setlistPublished),
    ).toEqual([true, true]);
  });

  it('lets the recurrence delete an occurrence that already had a reminder', async () => {
    const { token, userId } = await fixtures.account();
    const ministry = await fixtures.createMinistry(token);
    const eventId = await insertEvent(ministry.id, userId, { startsInMs: DAY_MS });
    await harness
      .get(PostgresDeliveryLog)
      .claim({ userId, eventId, kind: 'setlist', dueAt: new Date() });

    await harness.database.query('DELETE FROM events WHERE id = $1', [eventId]);

    const { rows } = await harness.database.query(
      'SELECT 1 FROM notification_deliveries WHERE event_id = $1',
      [eventId],
    );
    expect(rows).toEqual([]);
  });
});
