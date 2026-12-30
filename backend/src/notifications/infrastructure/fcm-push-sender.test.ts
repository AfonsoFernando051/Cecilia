import { generateKeyPairSync } from 'node:crypto';
import { interfaceMessages } from '@missa/i18n';
import { importSPKI, jwtVerify } from 'jose';
import { beforeAll, describe, expect, it } from 'vitest';
import type { ReminderNotice } from '../application/ports';
import { FcmPushSender } from './fcm-push-sender';

const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const SEND_URL = 'https://fcm.googleapis.com/v1/projects/cecilia-teste/messages:send';
const now = Date.parse('2026-12-19T19:00:00.000Z');

const notice: ReminderNotice = {
  kind: 'start',
  leadMinutes: 60,
  event: {
    id: 'event-1',
    title: 'Missa das 17h',
    startsAt: new Date('2026-12-19T20:00:00.000Z'),
    timezone: 'America/Sao_Paulo',
  },
};

let keys: { privateKey: string; publicKey: string };
beforeAll(() => {
  keys = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    publicKeyEncoding: { type: 'spki', format: 'pem' },
  });
});

interface Exchange {
  readonly url: string;
  readonly init: RequestInit;
}

/** O Google de mentira: responde ao token e ao envio, e guarda o que recebeu. */
function fakeGoogle(sendReplies: Response[] = []) {
  const exchanges: Exchange[] = [];
  let issued = 0;
  const http = (url: string | URL | Request, init: RequestInit = {}) => {
    exchanges.push({ url: String(url), init });
    if (String(url) === TOKEN_URL) {
      issued += 1;
      return Promise.resolve(Response.json({ access_token: `access-${issued}`, expires_in: 3600 }));
    }
    return Promise.resolve(sendReplies.shift() ?? Response.json({ name: 'projects/x/messages/1' }));
  };
  return { exchanges, http };
}

const sends = (exchanges: Exchange[]) => exchanges.filter(({ url }) => url === SEND_URL);
const tokenRequests = (exchanges: Exchange[]) => exchanges.filter(({ url }) => url === TOKEN_URL);
const fcmError = (status: number, code: string, errorCode?: string) =>
  Response.json(
    {
      error: {
        code: status,
        status: code,
        details: errorCode
          ? [{ '@type': 'type.googleapis.com/google.firebase.fcm.v1.FcmError', errorCode }]
          : [],
      },
    },
    { status },
  );

function sender(google: ReturnType<typeof fakeGoogle>, clock = { now }, timeoutMs?: number) {
  return new FcmPushSender({
    account: {
      projectId: 'cecilia-teste',
      clientEmail: 'push@cecilia-teste.iam.gserviceaccount.com',
      privateKey: keys.privateKey,
    },
    texts: interfaceMessages,
    http: google.http,
    now: () => clock.now,
    ...(timeoutMs !== undefined && { timeoutMs }),
  });
}

describe('FcmPushSender', () => {
  it('sends a sign-up notice for a day, without an event and without replacing another', async () => {
    const google = fakeGoogle();
    const sender = new FcmPushSender({
      account: {
        projectId: 'cecilia-teste',
        clientEmail: 'push@x.test',
        privateKey: keys.privateKey,
      },
      texts: interfaceMessages,
      http: google.http,
      now: () => now,
    });

    expect(await sender.send('token', { kind: 'signup', names: ['Maria S.'] })).toBe('sent');

    expect(JSON.parse(String(sends(google.exchanges)[0]?.init.body))).toEqual({
      message: {
        token: 'token',
        notification: { title: 'Conta nova no Cecília', body: 'Maria S. acabou de entrar.' },
        data: { kind: 'signup' },
        android: {
          priority: 'HIGH',
          ttl: '86400s',
          notification: { channel_id: 'reminders' },
        },
      },
    });
  });

  it('signs an assertion of the service account to get the access token', async () => {
    const google = fakeGoogle();

    expect(await sender(google).send('device-token', notice)).toBe('sent');

    const [request] = tokenRequests(google.exchanges);
    const form = new URLSearchParams(String(request?.init.body));
    expect(form.get('grant_type')).toBe('urn:ietf:params:oauth:grant-type:jwt-bearer');
    const { payload } = await jwtVerify(
      form.get('assertion') ?? '',
      await importSPKI(keys.publicKey, 'RS256'),
      {
        audience: TOKEN_URL,
        issuer: 'push@cecilia-teste.iam.gserviceaccount.com',
        // O relógio do remetente é o do teste; com o de verdade, a assinatura já teria vencido.
        currentDate: new Date(now),
      },
    );
    expect(payload.scope).toBe('https://www.googleapis.com/auth/firebase.messaging');
  });

  it('sends only the title, the day and time and the reason, opening the event', async () => {
    const google = fakeGoogle();

    await sender(google).send('device-token', notice);

    const [request] = sends(google.exchanges);
    expect(new Headers(request?.init.headers).get('authorization')).toBe('Bearer access-1');
    expect(JSON.parse(String(request?.init.body))).toEqual({
      message: {
        token: 'device-token',
        notification: {
          title: 'Missa das 17h começa em 1 hora',
          body: 'Sábado, 19 de dezembro, às 17h',
        },
        data: { eventId: 'event-1', kind: 'start' },
        android: {
          priority: 'HIGH',
          // Sem rede, o aviso espera até o início do evento e então expira.
          ttl: '3600s',
          notification: { channel_id: 'reminders', tag: 'start:event-1' },
        },
      },
    });
  });

  it('reuses the access token until it is about to expire', async () => {
    const google = fakeGoogle();
    const clock = { now };
    const push = sender(google, clock);

    await push.send('device-token', notice);
    clock.now += 50 * 60 * 1000;
    await push.send('device-token', notice);
    clock.now += 6 * 60 * 1000;
    await push.send('device-token', notice);

    expect(tokenRequests(google.exchanges)).toHaveLength(2);
  });

  it('gets a new access token once when the old one is refused', async () => {
    const google = fakeGoogle([fcmError(401, 'UNAUTHENTICATED')]);

    expect(await sender(google).send('device-token', notice)).toBe('sent');

    expect(tokenRequests(google.exchanges)).toHaveLength(2);
    expect(sends(google.exchanges)).toHaveLength(2);
  });

  it.each([
    ['not found', fcmError(404, 'NOT_FOUND', 'UNREGISTERED')],
    ['unregistered', fcmError(400, 'INVALID_ARGUMENT', 'UNREGISTERED')],
  ])('reports a token that is no longer valid (%s) as gone', async (_case, reply) => {
    expect(await sender(fakeGoogle([reply])).send('device-token', notice)).toBe('gone');
  });

  it.each([
    ['a malformed message', fcmError(400, 'INVALID_ARGUMENT')],
    ['an outage', fcmError(503, 'UNAVAILABLE')],
    ['the quota', fcmError(429, 'RESOURCE_EXHAUSTED', 'QUOTA_EXCEEDED')],
  ])('keeps the device after %s', async (_case, reply) => {
    expect(await sender(fakeGoogle([reply])).send('device-token', notice)).toBe('failed');
  });

  it('keeps the device when the network fails', async () => {
    const push = new FcmPushSender({
      account: { projectId: 'cecilia-teste', clientEmail: 'push@x', privateKey: keys.privateKey },
      texts: interfaceMessages,
      http: () => Promise.reject(new TypeError('fetch failed')),
      now: () => now,
    });

    expect(await push.send('device-token', notice)).toBe('failed');
  });

  it('asks for one access token when several reminders go out together', async () => {
    const google = fakeGoogle();
    const push = sender(google);

    const results = await Promise.all([push.send('a', notice), push.send('b', notice)]);

    expect(results).toEqual(['sent', 'sent']);
    expect(tokenRequests(google.exchanges)).toHaveLength(1);
  });

  it('asks again for the access token after a failed request', async () => {
    const google = fakeGoogle();
    let online = false;
    const http: typeof google.http = (url, init) =>
      online ? google.http(url, init) : Promise.reject(new Error('sem rede'));
    const push = sender({ ...google, http });

    expect(await push.send('a', notice)).toBe('failed');
    online = true;
    expect(await push.send('a', notice)).toBe('sent');
  });

  it.each([
    ['the access token', TOKEN_URL],
    ['the send', SEND_URL],
  ])('gives up when Google does not answer %s (DEM-103)', async (_, silent) => {
    const google = fakeGoogle();
    const http: typeof google.http = (url, init) =>
      String(url) === silent
        ? new Promise((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () => reject(new Error('prazo')));
          })
        : google.http(url, init);

    expect(await sender({ ...google, http }, { now }, 20).send('a', notice)).toBe('failed');
  });
});
