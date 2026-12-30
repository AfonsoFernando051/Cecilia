import { interfaceMessages } from '@missa/i18n';
import { decodeProtectedHeader, importJWK, jwtVerify } from 'jose';
import { describe, expect, it } from 'vitest';
import { fakeBrowser } from '../../../test/web-push-browser';
import type { ReminderNotice, WebPushAddress } from '../application/ports';
import { generateVapidKeys } from './vapid-keys';
import { webPushServicesAt, knownWebPushServices } from './web-push-services';
import { WebPushSender, type WebPushSenderOptions } from './web-push-sender';

const now = Date.parse('2026-12-19T19:00:00.000Z');
const HOUR_S = 60 * 60;
const vapid = { ...generateVapidKeys(), subject: 'mailto:avisos@cecilia.test' };
const browser = fakeBrowser();
const subscription: WebPushAddress = {
  platform: 'web',
  endpoint: 'https://fcm.googleapis.com/fcm/send/browser-1',
  keys: browser.keys,
};

/** A chave do exemplo da RFC 8291 com um bit trocado: um ponto fora da curva, sempre o mesmo. */
const OFF_CURVE = (() => {
  const point = Buffer.from(
    'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
    'base64url',
  );
  point[40] = (point[40] ?? 0) ^ 1;
  return point.toString('base64url');
})();

const event = {
  id: '3f0b8c1e-2a4d-4c6e-9b1a-7d5e3c2f1a0b',
  title: 'Missa das 17h',
  startsAt: new Date('2026-12-19T20:00:00.000Z'),
  timezone: 'America/Sao_Paulo',
};
const start: ReminderNotice = { kind: 'start', leadMinutes: 60, event };
const setlist: ReminderNotice = { kind: 'setlist', event };

interface Exchange {
  readonly url: string;
  readonly init: RequestInit;
}

/** O serviço de push de mentira: responde na ordem dada e guarda o que recebeu. */
function fakePushService(replies: Response[] = []) {
  const exchanges: Exchange[] = [];
  const http = (url: string, init: RequestInit) => {
    exchanges.push({ url, init });
    return Promise.resolve(replies.shift() ?? new Response(null, { status: 201 }));
  };
  return { exchanges, http };
}

function sender(
  service: Pick<ReturnType<typeof fakePushService>, 'http'>,
  options: Partial<WebPushSenderOptions> & { clock?: { now: number } } = {},
) {
  const clock = options.clock ?? { now };
  return new WebPushSender({
    vapid,
    texts: interfaceMessages,
    services: knownWebPushServices,
    http: service.http,
    now: () => clock.now,
    ...options,
  });
}

const headersOf = (exchange: Exchange | undefined) => new Headers(exchange?.init.headers);
const bodyOf = (exchange: Exchange | undefined) =>
  new Uint8Array(exchange?.init.body as ArrayBuffer);

/** O JWT e a chave do cabeçalho `Authorization: vapid t=…, k=…` (RFC 8292). */
function vapidOf(exchange: Exchange | undefined) {
  const match = /^vapid t=([^,]+), k=(.+)$/.exec(headersOf(exchange).get('authorization') ?? '');
  return { token: match?.[1] ?? '', key: match?.[2] ?? '' };
}

async function verify(token: string, audience: string) {
  const point = Buffer.from(vapid.publicKey, 'base64url');
  const key = await importJWK(
    {
      kty: 'EC',
      crv: 'P-256',
      x: point.subarray(1, 33).toString('base64url'),
      y: point.subarray(33).toString('base64url'),
    },
    'ES256',
  );
  return jwtVerify(token, key, { audience, currentDate: new Date(now) });
}

describe('WebPushSender', () => {
  it('sends only the title, the day and time, the reason and the event, encrypted for the browser', async () => {
    const service = fakePushService();

    expect(await sender(service).send(subscription, start)).toBe('sent');

    const [exchange] = service.exchanges;
    expect(exchange?.url).toBe(subscription.endpoint);
    expect(exchange?.init.method).toBe('POST');
    expect(JSON.parse(browser.decrypt(bodyOf(exchange)))).toEqual({
      title: 'Missa das 17h começa em 1 hora',
      body: 'Sábado, 19 de dezembro, às 17h',
      eventId: event.id,
      kind: 'start',
    });
    expect(headersOf(exchange).get('content-encoding')).toBe('aes128gcm');
    expect(headersOf(exchange).get('content-type')).toBe('application/octet-stream');
  });

  it('sends a sign-up notice for a day, without an event and without replacing another', async () => {
    const service = fakePushService();

    await sender(service).send(subscription, { kind: 'signup', names: ['Maria S.', 'Ana'] });

    const [exchange] = service.exchanges;
    expect(JSON.parse(browser.decrypt(bodyOf(exchange)))).toEqual({
      title: '2 contas novas no Cecília',
      body: 'Maria S. e mais 1 pessoa acabaram de entrar.',
      kind: 'signup',
    });
    expect(headersOf(exchange).get('ttl')).toBe(String(24 * HOUR_S));
    expect(headersOf(exchange).has('topic')).toBe(false);
  });

  it('identifies the server with a VAPID token for the origin of the push service', async () => {
    const service = fakePushService();

    await sender(service).send(subscription, start);

    const { token, key } = vapidOf(service.exchanges[0]);
    expect(key).toBe(vapid.publicKey);
    expect(decodeProtectedHeader(token)).toEqual({ typ: 'JWT', alg: 'ES256' });
    const { payload } = await verify(token, 'https://fcm.googleapis.com');
    expect(payload.sub).toBe('mailto:avisos@cecilia.test');
    expect(payload.exp).toBe(now / 1000 + 12 * HOUR_S);
  });

  it('reuses the token of each push service until an hour before it expires', async () => {
    const service = fakePushService();
    const clock = { now };
    const push = sender(service, { clock });
    const firefox = {
      ...subscription,
      endpoint: 'https://updates.push.services.mozilla.com/wpush/v2/x',
    };

    await push.send(subscription, start);
    await push.send(firefox, start);
    clock.now += 10 * HOUR_S * 1000;
    await push.send(subscription, start);
    clock.now += 2 * HOUR_S * 1000;
    await push.send(subscription, start);

    const [chrome, mozilla, reused, renewed] = service.exchanges.map((one) => vapidOf(one).token);
    expect(mozilla).not.toBe(chrome);
    expect(reused).toBe(chrome);
    expect(renewed).not.toBe(chrome);
  });

  it('lets the reminder wait for the browser only until the event starts', async () => {
    const service = fakePushService();
    const clock = { now };
    const push = sender(service, { clock });

    await push.send(subscription, start);
    clock.now = event.startsAt.getTime() + 60_000;
    await push.send(subscription, start);

    expect(service.exchanges.map((one) => headersOf(one).get('ttl'))).toEqual(['3600', '0']);
  });

  it('marks the start warning as urgent and the setlist reminder as normal', async () => {
    const service = fakePushService();

    await sender(service).send(subscription, start);
    await sender(service).send(subscription, setlist);

    expect(service.exchanges.map((one) => headersOf(one).get('urgency'))).toEqual([
      'high',
      'normal',
    ]);
  });

  it('gives a new reminder of the same event and kind the same topic, so it replaces the pending one', async () => {
    const service = fakePushService();
    const other = { ...event, id: '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d' };
    const push = sender(service);

    await push.send(subscription, start);
    await push.send(subscription, start);
    await push.send(subscription, setlist);
    await push.send(subscription, { ...start, event: other });

    const topics = service.exchanges.map((one) => headersOf(one).get('topic') ?? '');
    for (const topic of topics) expect(topic).toMatch(/^[A-Za-z0-9_-]{1,32}$/);
    expect(topics[1]).toBe(topics[0]);
    expect(new Set(topics).size).toBe(3);
    // O serviço de push não lê o evento: o tópico não o mostra.
    expect(topics.some((topic) => topic.includes(event.id.slice(0, 8)))).toBe(false);
  });

  it('never follows a redirect of the push service', async () => {
    const service = fakePushService([
      new Response(null, { status: 307, headers: { location: 'http://10.0.0.1/' } }),
    ]);

    expect(await sender(service).send(subscription, start)).toBe('failed');
    expect(service.exchanges[0]?.init.redirect).toBe('manual');
  });

  it.each([200, 201, 202])('counts a %i as sent', async (status) => {
    const service = fakePushService([new Response(null, { status })]);

    expect(await sender(service).send(subscription, start)).toBe('sent');
  });

  it.each([404, 410])(
    'reports a subscription the push service no longer has (%i) as gone',
    async (status) => {
      const service = fakePushService([new Response(null, { status })]);

      expect(await sender(service).send(subscription, start)).toBe('gone');
    },
  );

  it.each([
    ['a malformed request', 400],
    ['a refused VAPID token', 401],
    ['a key that is not the one of the subscription', 403],
    ['a payload too large', 413],
    ['the rate limit', 429],
    ['an error of the push service', 500],
    ['an outage', 503],
  ])('keeps the subscription after %s, logging only the status', async (_case, status) => {
    const logged: string[] = [];
    const service = fakePushService([new Response('detalhe do serviço', { status })]);

    expect(
      await sender(service, { log: (message) => logged.push(message) }).send(subscription, start),
    ).toBe('failed');
    expect(logged).toEqual([`Web push refused with status ${status}`]);
  });

  it('keeps the subscription when the network fails', async () => {
    const push = sender({ http: () => Promise.reject(new TypeError('fetch failed')) });

    expect(await push.send(subscription, start)).toBe('failed');
  });

  it('gives up on a push service that does not answer in time', async () => {
    const silent = (_url: string, init: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init.signal?.addEventListener('abort', () => reject(init.signal?.reason));
      });

    expect(await sender({ http: silent }, { timeoutMs: 5 }).send(subscription, start)).toBe(
      'failed',
    );
  });

  it('never posts to an address outside the known push services, and drops it', async () => {
    const service = fakePushService();
    const elsewhere = { ...subscription, endpoint: 'https://10.0.0.1/push' };

    expect(await sender(service).send(elsewhere, start)).toBe('gone');
    expect(service.exchanges).toEqual([]);
  });

  it('posts to a local push service only when a test gives its origin', async () => {
    const service = fakePushService();
    const local = { ...subscription, endpoint: 'http://127.0.0.1:4100/push/browser-1' };
    const push = sender(service, { services: webPushServicesAt(['http://127.0.0.1:4100']) });

    expect(await push.send(local, start)).toBe('sent');
    expect(
      (await verify(vapidOf(service.exchanges[0]).token, 'http://127.0.0.1:4100')).payload.sub,
    ).toBe(vapid.subject);
  });

  describe('accepts', () => {
    const push = sender(fakePushService());

    it('accepts a subscription of a known push service with valid keys', () => {
      expect(push.accepts(subscription)).toBe(true);
    });

    it.each([
      ['an unknown push service', { endpoint: 'https://push.example.com/x' }],
      ['a key off the P-256 curve', { keys: { ...browser.keys, p256dh: OFF_CURVE } }],
      ['a short authentication secret', { keys: { ...browser.keys, auth: 'AAAA' } }],
    ])('refuses %s', (_case, change) => {
      expect(push.accepts({ ...subscription, ...change })).toBe(false);
    });
  });
});
