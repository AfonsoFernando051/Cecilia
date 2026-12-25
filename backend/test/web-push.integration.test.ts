/** Os avisos no navegador por Web Push (ADR-044, BR44, BR45), com o PostgreSQL de verdade. */
import { randomUUID } from 'node:crypto';
import { inspect } from 'node:util';
import { Logger } from '@nestjs/common';
import { DEFAULT_NOTIFICATION_PREFERENCES, localDateOf } from '@missa/domain';
import { decodeProtectedHeader, importJWK, jwtVerify } from 'jose';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { ReminderDispatch } from '../src/notifications';
import { generateVapidKeys } from '../src/notifications/infrastructure/vapid-keys';
import { Metrics } from '../src/observability';
import {
  startFakePushService,
  type FakePushService,
  type SubscribedBrowser,
} from './fake-push-service';
import { startHarness, type Harness } from './harness';
import { errorMessage, ministryFixtures } from './ministry-fixtures';
import { reminderFixtures, sessionOf } from './reminder-fixtures';

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
const vapid = { ...generateVapidKeys(), subject: 'mailto:avisos@cecilia.test' };

/** Chaves de um navegador de verdade (o da RFC 8291), para os pedidos que não chegam a enviar. */
const rfcKeys = {
  p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
  auth: 'BTBZMqHH6r4Tts7J_aSIgg',
};

interface StoredSubscription {
  readonly sessionId: string;
  readonly platform: string;
  readonly token: string | null;
  readonly endpoint: string | null;
  readonly p256dh: string | null;
  readonly auth: string | null;
  readonly lastUsedAt: Date | null;
}

interface Reminder {
  readonly kind: string;
}

async function subscriptionsOf(harness: Harness, userId: string) {
  const { rows } = await harness.database.query<StoredSubscription>(
    `SELECT session_id AS "sessionId", platform, token, endpoint, p256dh, auth,
            last_used_at AS "lastUsedAt"
     FROM push_subscriptions WHERE user_id = $1 ORDER BY created_at, endpoint`,
    [userId],
  );
  return rows;
}

const subscribe = (harness: Harness, token: string, body: object) =>
  harness.request('/push/subscriptions', token, { body: { ...body } });

describe('browser subscriptions, with the push services of production', () => {
  let harness: Harness;
  const fixtures = ministryFixtures(() => harness);
  beforeAll(async () => (harness = await startHarness({ push: { webPush: vapid } })), 30_000);
  afterAll(() => harness?.stop());

  it('accepts a browser of a known push service', async () => {
    const { token, userId } = await fixtures.account();
    const endpoint = `https://fcm.googleapis.com/fcm/send/${randomUUID()}`;

    const response = await subscribe(harness, token, { platform: 'web', endpoint, keys: rfcKeys });

    expect(response.status).toBe(204);
    expect(await subscriptionsOf(harness, userId)).toEqual([
      expect.objectContaining({ platform: 'web', endpoint }),
    ]);
  });

  it.each([
    ['a service of the local network', 'http://127.0.0.1:9091/metrics'],
    ['an IP address', 'https://10.0.0.1/push/abc'],
    ['another port of a known service', 'https://fcm.googleapis.com:8443/fcm/send/abc'],
    ['an unknown host', 'https://push.example.com/abc'],
  ])('refuses %s, against SSRF', async (_case, endpoint) => {
    const { token, userId } = await fixtures.account();

    const response = await subscribe(harness, token, { platform: 'web', endpoint, keys: rfcKeys });

    expect(response.status).toBe(400);
    expect(await errorMessage(response)).toBe('invalid-push-subscription');
    expect(await subscriptionsOf(harness, userId)).toEqual([]);
  });
});

describe('Web Push with a local push service', () => {
  let service: FakePushService;
  let harness: Harness;
  const fixtures = ministryFixtures(() => harness);
  const { insertEvent, publish } = reminderFixtures(() => harness);

  beforeAll(async () => {
    service = await startFakePushService();
    harness = await startHarness({
      push: { webPush: { ...vapid, serviceOrigins: [service.origin] } },
    });
  }, 30_000);
  afterAll(async () => {
    await harness?.stop();
    await service?.stop();
  });

  /** Uma conta com o próprio ministério e um navegador inscrito na sessão dela. */
  async function memberWithBrowser() {
    const { token, userId } = await fixtures.account();
    const ministry = await fixtures.createMinistry(token);
    const browser = service.browser();
    expect((await subscribe(harness, token, browser.subscription)).status).toBe(204);
    return { token, userId, ministry, browser };
  }

  /** Mais uma sessão da mesma pessoa, como outro navegador em que ela entrou. */
  async function sameAccountTwice() {
    const subject = `account-${randomUUID()}`;
    const first = await harness.signToken(subject);
    const second = await harness.signToken(subject);
    const me = (await (await harness.request('/me', first)).json()) as { id: string };
    return { first, second, userId: me.id };
  }

  const round = () => harness.get(ReminderDispatch).run();

  /**
   * A rodada agendada também roda a cada minuto: quem envia pode ser ela. O registro do envio
   * garante que só uma das duas manda cada aviso.
   */
  const receivedBy = async (browser: SubscribedBrowser, count: number) => {
    await vi.waitFor(() => expect(browser.messages()).toHaveLength(count));
    return browser.messages();
  };

  const deliveriesOf = async (userId: string) => {
    const { rows } = await harness.database.query<{ eventId: string; kind: string }>(
      `SELECT event_id AS "eventId", kind FROM notification_deliveries WHERE user_id = $1
       ORDER BY sent_at`,
      [userId],
    );
    return rows;
  };

  describe('subscriptions', () => {
    it('gives the browser the public VAPID key and the web channel', async () => {
      const { token } = await fixtures.account();

      expect(await (await harness.request('/push/config', token)).json()).toEqual({
        channels: [],
        webPushPublicKey: vapid.publicKey,
      });
    });

    it('ties the browser to the session, with the address and the keys of its subscription', async () => {
      const { token, userId } = await fixtures.account();
      const browser = service.browser();

      expect((await subscribe(harness, token, browser.subscription)).status).toBe(204);

      expect(await subscriptionsOf(harness, userId)).toEqual([
        {
          sessionId: sessionOf(token),
          platform: 'web',
          token: null,
          endpoint: browser.subscription.endpoint,
          p256dh: browser.subscription.keys.p256dh,
          auth: browser.subscription.keys.auth,
          lastUsedAt: null,
        },
      ]);
      expect(await (await harness.request('/push/subscriptions/current', token)).json()).toEqual({
        active: true,
        expired: false,
      });
      expect(harness.get(Metrics).render()).toMatch(
        /cecilia_push_subscriptions_total\{channel="web",result="active"\} [1-9]/,
      );
    });

    it('keeps one subscription per session and moves an address, with its new keys, to the newest session', async () => {
      const { token, userId } = await fixtures.account();
      const older = service.browser();
      const newer = service.browser();
      await subscribe(harness, token, older.subscription);
      await subscribe(harness, token, newer.subscription);
      expect((await subscriptionsOf(harness, userId)).map(({ endpoint }) => endpoint)).toEqual([
        newer.subscription.endpoint,
      ]);

      // Outra pessoa entra no mesmo navegador, que renova a inscrição com chaves novas.
      const other = await fixtures.account();
      const renewedKeys = service.browser().subscription.keys;
      const moved = await subscribe(harness, other.token, {
        ...newer.subscription,
        keys: renewedKeys,
      });

      expect(moved.status).toBe(204);
      expect(await subscriptionsOf(harness, userId)).toEqual([]);
      expect(await subscriptionsOf(harness, other.userId)).toEqual([
        expect.objectContaining({
          sessionId: sessionOf(other.token),
          endpoint: newer.subscription.endpoint,
          p256dh: renewedKeys.p256dh,
          auth: renewedKeys.auth,
        }),
      ]);
    });

    it('turns off the browser of this session only', async () => {
      const { first, second, userId } = await sameAccountTwice();
      await subscribe(harness, first, service.browser().subscription);
      await subscribe(harness, second, service.browser().subscription);

      const response = await harness.request('/push/subscriptions/current', first, {
        method: 'DELETE',
      });

      expect(response.status).toBe(204);
      expect((await subscriptionsOf(harness, userId)).map(({ sessionId }) => sessionId)).toEqual([
        sessionOf(second),
      ]);
    });

    const renew = (token: string, body: object) =>
      harness.request('/push/subscriptions/current', token, { method: 'PUT', body: { ...body } });

    it('renews the address of a browser that is on, and turns on none that is off', async () => {
      const { token, userId } = await fixtures.account();
      const off = await renew(token, service.browser().subscription);
      expect([off.status, await off.json()]).toEqual([200, { active: false }]);
      expect(await subscriptionsOf(harness, userId)).toEqual([]);

      await subscribe(harness, token, service.browser().subscription);
      const { subscription } = service.browser();
      const on = await renew(token, subscription);

      expect([on.status, await on.json()]).toEqual([200, { active: true }]);
      expect((await subscriptionsOf(harness, userId)).map(({ endpoint }) => endpoint)).toEqual([
        subscription.endpoint,
      ]);
    });

    it('accepts two tabs turning the browser on at the same time', async () => {
      for (let attempt = 0; attempt < 10; attempt += 1) {
        const { token, userId } = await fixtures.account();
        const [first, second] = [service.browser(), service.browser()];

        const responses = await Promise.all([
          subscribe(harness, token, first.subscription),
          subscribe(harness, token, second.subscription),
          subscribe(harness, token, second.subscription),
        ]);

        expect(responses.map(({ status }) => status)).toEqual([204, 204, 204]);
        expect(await subscriptionsOf(harness, userId)).toHaveLength(1);
      }
    });

    it('stays off when the person turns it off during a renewal', async () => {
      for (let attempt = 0; attempt < 15; attempt += 1) {
        const { token, userId } = await fixtures.account();
        await subscribe(harness, token, service.browser().subscription);

        await Promise.all([
          renew(token, service.browser().subscription),
          harness.request('/push/subscriptions/current', token, { method: 'DELETE' }),
        ]);

        expect(await subscriptionsOf(harness, userId)).toEqual([]);
      }
    });

    it('refuses a push service that a test did not give, such as another local port', async () => {
      const { token, userId } = await fixtures.account();
      const elsewhere = { ...service.browser().subscription, endpoint: 'http://127.0.0.1:1/push' };

      const response = await subscribe(harness, token, elsewhere);

      expect(response.status).toBe(400);
      expect(await errorMessage(response)).toBe('invalid-push-subscription');
      expect(await subscriptionsOf(harness, userId)).toEqual([]);
    });

    it('refuses a key off the P-256 curve, which could leak the server key', async () => {
      const { token } = await fixtures.account();
      const point = Buffer.from(rfcKeys.p256dh, 'base64url');
      point[40] = (point[40] ?? 0) ^ 1;
      const offCurve = { ...service.browser().subscription };

      const response = await subscribe(harness, token, {
        ...offCurve,
        keys: { ...offCurve.keys, p256dh: point.toString('base64url') },
      });

      expect(response.status).toBe(400);
      expect(await errorMessage(response)).toBe('invalid-push-subscription');
    });

    const valid = () => service.browser().subscription;
    const bytes = (length: number, first = 4) =>
      Buffer.concat([Buffer.from([first]), Buffer.alloc(length - 1, 7)]).toString('base64url');

    it.each([
      ['an address that is not a URL', () => ({ ...valid(), endpoint: 'not a url' })],
      [
        'an address over 2048 characters',
        () => ({ ...valid(), endpoint: `${valid().endpoint}/${'a'.repeat(2048)}` }),
      ],
      [
        'a public key of 64 octets',
        () => ({ ...valid(), keys: { ...valid().keys, p256dh: bytes(64) } }),
      ],
      [
        'a compressed public key',
        () => ({ ...valid(), keys: { ...valid().keys, p256dh: bytes(65, 3) } }),
      ],
      [
        'a public key in another alphabet',
        () => ({ ...valid(), keys: { ...valid().keys, p256dh: `${rfcKeys.p256dh.slice(1)}+` } }),
      ],
      [
        'an authentication secret of 15 octets',
        () => ({ ...valid(), keys: { ...valid().keys, auth: bytes(15) } }),
      ],
      ['no keys', () => ({ platform: 'web', endpoint: valid().endpoint })],
      ['the expiration time of toJSON()', () => ({ ...valid(), expirationTime: null })],
      ['a token instead of the keys', () => ({ platform: 'web', token: 'browser' })],
      ['an unknown platform', () => ({ platform: 'windows', token: 'browser' })],
    ])('refuses %s', async (_case, body) => {
      const { token, userId } = await fixtures.account();

      expect((await subscribe(harness, token, body())).status).toBe(400);
      expect(await subscriptionsOf(harness, userId)).toEqual([]);
    });

    it('keeps the address and the keys of the browser out of the request logs', async () => {
      const { token } = await fixtures.account();
      const browser = service.browser().subscription;
      await subscribe(harness, token, browser);

      const logs = JSON.stringify(harness.logs);

      expect(logs).not.toContain(new URL(browser.endpoint).pathname);
      expect(logs).not.toContain(browser.keys.p256dh);
      expect(logs).not.toContain(browser.keys.auth);
    });
  });

  describe('the round of reminders', () => {
    it('sends the due setlist reminder, encrypted for the browser and signed for its push service', async () => {
      const { userId, ministry, browser } = await memberWithBrowser();
      const eventId = await insertEvent(ministry.id, userId, { startsInMs: 2 * DAY_MS + HOUR_MS });

      await round();

      const [message] = await receivedBy(browser, 1);
      expect(message?.payload).toEqual({
        title: 'Repertório por publicar',
        body: expect.stringContaining('O repertório de Missa das 17h de '),
        eventId,
        kind: 'setlist',
      });
      const headers = message?.headers ?? {};
      expect(headers['content-encoding']).toBe('aes128gcm');
      expect(headers.urgency).toBe('normal');
      expect(headers.topic).toMatch(/^[A-Za-z0-9_-]{32}$/);
      // Sem rede, o aviso espera até o início do evento.
      const ttl = Number(headers.ttl);
      expect(ttl).toBeGreaterThan((2 * DAY_MS) / 1000);
      expect(ttl).toBeLessThanOrEqual((2 * DAY_MS + HOUR_MS) / 1000);

      const [, jwt, key] = /^vapid t=([^,]+), k=(.+)$/.exec(headers.authorization ?? '') ?? [];
      expect(key).toBe(vapid.publicKey);
      expect(decodeProtectedHeader(jwt ?? '')).toMatchObject({ alg: 'ES256' });
      const point = Buffer.from(vapid.publicKey, 'base64url');
      const publicJwk = {
        kty: 'EC',
        crv: 'P-256',
        x: point.subarray(1, 33).toString('base64url'),
        y: point.subarray(33).toString('base64url'),
      };
      const { payload } = await jwtVerify(jwt ?? '', await importJWK(publicJwk, 'ES256'), {
        audience: service.origin,
      });
      expect(payload.sub).toBe(vapid.subject);

      expect(await deliveriesOf(userId)).toEqual([{ eventId, kind: 'setlist' }]);
      expect((await subscriptionsOf(harness, userId))[0]?.lastUsedAt).toBeInstanceOf(Date);
    });

    it('warns about the start with the lead the person chose', async () => {
      const { token, userId, ministry, browser } = await memberWithBrowser();
      await harness.request('/me/notification-preferences', token, {
        method: 'PUT',
        body: { ...DEFAULT_NOTIFICATION_PREFERENCES, start: { enabled: true, leadMinutes: 30 } },
      });
      const eventId = await insertEvent(ministry.id, userId, { startsInMs: 20 * MINUTE_MS });
      await publish(eventId, userId);

      await round();

      const [message] = await receivedBy(browser, 1);
      expect(message?.payload).toMatchObject({
        title: 'Missa das 17h começa em 30 minutos',
        kind: 'start',
        eventId,
      });
      expect(message?.headers.urgency).toBe('high');
    });

    it('sends nothing when the person turned both reminders off', async () => {
      const { token, userId, ministry, browser } = await memberWithBrowser();
      await harness.request('/me/notification-preferences', token, {
        method: 'PUT',
        body: {
          setlist: { ...DEFAULT_NOTIFICATION_PREFERENCES.setlist, enabled: false },
          start: { ...DEFAULT_NOTIFICATION_PREFERENCES.start, enabled: false },
        },
      });
      await insertEvent(ministry.id, userId, { startsInMs: 30 * MINUTE_MS });

      await round();

      expect(browser.messages()).toEqual([]);
      expect(await deliveriesOf(userId)).toEqual([]);
    });

    it('stops reminding to publish once the setlist is published, still warning about the start', async () => {
      const { userId, ministry, browser } = await memberWithBrowser();
      const eventId = await insertEvent(ministry.id, userId, { startsInMs: 30 * MINUTE_MS });
      await publish(eventId, userId);

      await round();

      expect((await receivedBy(browser, 1)).map(({ payload }) => payload)).toEqual([
        expect.objectContaining({ kind: 'start', eventId }),
      ]);
    });

    it('sends nothing for an event cancelled, finished or already started', async () => {
      const { userId, ministry, browser } = await memberWithBrowser();
      await insertEvent(ministry.id, userId, { startsInMs: DAY_MS, status: 'cancelled' });
      await insertEvent(ministry.id, userId, { startsInMs: 30 * MINUTE_MS, finished: true });
      await insertEvent(ministry.id, userId, { startsInMs: -MINUTE_MS });

      await round();

      expect(browser.messages()).toEqual([]);
    });

    it('stops reminding a member removed from the ministry', async () => {
      const { admin, guest, ministry, guestMemberId } = await fixtures.ministryWith('Músicos');
      const browser = service.browser();
      await subscribe(harness, guest.token, browser.subscription);
      const before = await insertEvent(ministry.id, admin.userId, { startsInMs: DAY_MS });
      await round();
      expect((await receivedBy(browser, 1))[0]?.payload).toMatchObject({ eventId: before });

      await harness.database.query(`UPDATE ministry_members SET status = 'revoked' WHERE id = $1`, [
        guestMemberId,
      ]);
      await insertEvent(ministry.id, admin.userId, { startsInMs: DAY_MS });
      await round();

      expect(browser.messages()).toHaveLength(1);
    });

    it('drops the browser of a session that ended, without sending to it', async () => {
      const { token, userId, ministry, browser } = await memberWithBrowser();
      await insertEvent(ministry.id, userId, { startsInMs: DAY_MS });
      await round();
      await receivedBy(browser, 1);

      await harness.database.query(
        `UPDATE auth_sessions SET revoked_at = now(), revoked_reason = 'logout' WHERE id = $1`,
        [sessionOf(token)],
      );
      await insertEvent(ministry.id, userId, { startsInMs: DAY_MS });
      await round();

      expect(browser.messages()).toHaveLength(1);
      expect(await subscriptionsOf(harness, userId)).toEqual([]);
    });

    it('reminds again at the new instant when the event changes date and time', async () => {
      const { userId, ministry, browser } = await memberWithBrowser();
      const eventId = await insertEvent(ministry.id, userId, { startsInMs: 2 * DAY_MS + HOUR_MS });
      await round();
      await receivedBy(browser, 1);

      await harness.database.query(
        `UPDATE events SET starts_at = now() + interval '1 day 1 hour' WHERE id = $1`,
        [eventId],
      );
      await round();

      expect((await receivedBy(browser, 2)).map(({ payload }) => payload)).toEqual([
        expect.objectContaining({ kind: 'setlist', eventId }),
        expect.objectContaining({ kind: 'setlist', eventId }),
      ]);
      expect(await deliveriesOf(userId)).toHaveLength(2);
    });

    it('reminds about an occurrence of a recurring event like any event', async () => {
      const { token, ministry, browser } = await memberWithBrowser();
      const zone = 'America/Sao_Paulo';
      const startsOn = localDateOf(new Date(Date.now() + 2 * DAY_MS).toISOString(), zone);
      const weekday = new Date(`${startsOn}T12:00:00Z`).getUTCDay();
      const created = await harness.request(`/ministries/${ministry.id}/recurrences`, token, {
        body: {
          type: 'mass',
          title: 'Missa semanal (fictícia)',
          location: 'Capela de teste',
          timezone: zone,
          startTime: '19:00',
          rule: {
            startsOn,
            pattern: { frequency: 'weekly', interval: 1, weekdays: [weekday] },
            end: { kind: 'never' },
          },
        },
      });
      expect(created.status).toBe(201);
      const { firstOccurrence } = (await created.json()) as { firstOccurrence: { id: string } };
      // Os instantes anteriores à criação não contam: a ocorrência passa a existir há um mês.
      await harness.database.query(
        `UPDATE events SET created_at = now() - interval '30 days' WHERE id = $1`,
        [firstOccurrence.id],
      );

      await round();

      expect((await receivedBy(browser, 1))[0]?.payload).toMatchObject({
        kind: 'setlist',
        eventId: firstOccurrence.id,
        title: 'Repertório por publicar',
        body: expect.stringContaining('Missa semanal (fictícia)'),
      });
    });

    it('reaches every browser of the person, with one record of the reminder', async () => {
      const { first, second, userId } = await sameAccountTwice();
      const ministry = await fixtures.createMinistry(first);
      const laptop = service.browser();
      const phone = service.browser();
      await subscribe(harness, first, laptop.subscription);
      await subscribe(harness, second, phone.subscription);
      const eventId = await insertEvent(ministry.id, userId, { startsInMs: DAY_MS });

      await round();

      expect((await receivedBy(laptop, 1))[0]?.payload).toMatchObject({ eventId });
      expect((await receivedBy(phone, 1))[0]?.payload).toMatchObject({ eventId });
      expect(await deliveriesOf(userId)).toEqual([{ eventId, kind: 'setlist' }]);
    });

    it('never sends the same reminder twice, even in rounds at the same time', async () => {
      const { userId, ministry, browser } = await memberWithBrowser();
      await insertEvent(ministry.id, userId, { startsInMs: DAY_MS });

      await Promise.all([round(), round()]);
      await round();

      expect(await receivedBy(browser, 1)).toHaveLength(1);
    });

    it('reaches the others at once while the push service does not answer some (DEM-103)', async () => {
      const silent = [await memberWithBrowser(), await memberWithBrowser()];
      const answered = await memberWithBrowser();
      for (const { browser } of silent) browser.hang();
      for (const { userId, ministry } of [...silent, answered]) {
        await insertEvent(ministry.id, userId, { startsInMs: 30 * MINUTE_MS });
      }

      const running = round();

      await vi.waitFor(() => expect(answered.browser.messages()).not.toHaveLength(0), 3_000);
      // Os presos desistem no prazo de 10 segundos, e a rodada termina, sem repetir aviso.
      await running;
      const kinds = answered.browser.messages().map(({ payload }) => (payload as Reminder).kind);
      expect(kinds).toHaveLength(new Set(kinds).size);
    }, 30_000);

    it('stops sending to the subscriptions the push service says are gone, and keeps one after a failure', async () => {
      const subject = `account-${randomUUID()}`;
      const sessions = [
        await harness.signToken(subject),
        await harness.signToken(subject),
        await harness.signToken(subject),
      ];
      const userId = ((await (await harness.request('/me', sessions[0])).json()) as { id: string })
        .id;
      const ministry = await fixtures.createMinistry(sessions[0] ?? '');
      const [gone, missing, failing] = [service.browser(), service.browser(), service.browser()];
      gone.answer(410);
      missing.answer(404);
      failing.answer(500);
      for (const [index, browser] of [gone, missing, failing].entries()) {
        await subscribe(harness, sessions[index] ?? '', browser.subscription);
      }
      await insertEvent(ministry.id, userId, { startsInMs: DAY_MS });

      await round();

      const stateOf = async (token: string) =>
        (await harness.request('/push/subscriptions/current', token)).json();
      await vi.waitFor(async () =>
        expect(await Promise.all(sessions.map(stateOf))).toEqual([
          { active: false, expired: true },
          { active: false, expired: true },
          { active: true, expired: false },
        ]),
      );
      const attempts = [gone, missing, failing].map((browser) => browser.messages().length);

      await insertEvent(ministry.id, userId, { startsInMs: DAY_MS });
      await round();
      await vi.waitFor(() => expect(failing.messages()).toHaveLength((attempts[2] ?? 0) + 1));
      expect([gone, missing].map((browser) => browser.messages().length)).toEqual(
        attempts.slice(0, 2),
      );
    });

    it('receives again after the renewal of an address that was gone, without the person', async () => {
      const { token, userId, ministry, browser } = await memberWithBrowser();
      browser.answer(410);
      await insertEvent(ministry.id, userId, { startsInMs: DAY_MS });
      await round();
      await vi.waitFor(async () =>
        expect(
          await (await harness.request('/push/subscriptions/current', token)).json(),
        ).toMatchObject({ expired: true }),
      );

      const renewed = service.browser();
      await harness.request('/push/subscriptions/current', token, {
        method: 'PUT',
        body: { ...renewed.subscription },
      });
      const eventId = await insertEvent(ministry.id, userId, { startsInMs: DAY_MS });
      await round();

      expect((await receivedBy(renewed, 1))[0]?.payload).toMatchObject({ eventId });
    });

    it('never writes the address or the keys of the browser to the application log', async () => {
      const written: unknown[] = [];
      const methods = ['log', 'warn', 'error', 'debug', 'verbose', 'fatal'] as const;
      const spies = methods.map((method) =>
        vi.spyOn(Logger.prototype, method).mockImplementation((...parts: unknown[]) => {
          written.push(...parts);
        }),
      );
      try {
        const { userId, ministry, browser } = await memberWithBrowser();
        browser.answer(500);
        await insertEvent(ministry.id, userId, { startsInMs: DAY_MS });
        await round();
        await vi.waitFor(() => expect(browser.messages()).toHaveLength(1));

        const { endpoint, keys } = browser.subscription;
        const log = inspect(written, { depth: 6 });
        expect(log).not.toContain(new URL(endpoint).pathname);
        expect(log).not.toContain(keys.p256dh);
        expect(log).not.toContain(keys.auth);
      } finally {
        for (const spy of spies) spy.mockRestore();
      }
    });
  });
});
