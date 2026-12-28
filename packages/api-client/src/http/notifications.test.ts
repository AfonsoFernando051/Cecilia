import { DEFAULT_NOTIFICATION_PREFERENCES } from '@missa/domain';
import { describe, expect, it } from 'vitest';
import { BASE_URL, fakeServer } from './fake-server';
import { createSender } from './http';
import { createHttpNotificationsApi } from './notifications';

const chosen = {
  setlist: { enabled: true, leadDays: 7, repeatHours: null },
  start: { enabled: false, leadMinutes: 1440 },
  roster: { enabled: false },
} as const;

function setup(routes: Parameters<typeof fakeServer>[0]) {
  const server = fakeServer(routes);
  const send = createSender({ baseUrl: BASE_URL, fetch: server.fetch }, 'omit');
  return { server, api: createHttpNotificationsApi(send) };
}

describe('notifications over HTTP (ADR-044)', () => {
  it('reads and changes the preferences of the account', async () => {
    const { server, api } = setup({
      'GET /me/notification-preferences': { status: 200, body: DEFAULT_NOTIFICATION_PREFERENCES },
      'PUT /me/notification-preferences': { status: 200, body: chosen },
    });

    await expect(api.preferences()).resolves.toEqual(DEFAULT_NOTIFICATION_PREFERENCES);
    await expect(api.changePreferences(chosen)).resolves.toEqual(chosen);
    expect(server.calls.at(-1)?.body).toEqual(chosen);
  });

  it('takes the roster notices as on when the server is from before them', async () => {
    const { setlist, start } = chosen;
    const { api } = setup({
      'GET /me/notification-preferences': { status: 200, body: { setlist, start } },
    });

    expect((await api.preferences()).roster).toEqual({ enabled: true });
  });

  it('refuses preferences outside the options as an unexpected response', async () => {
    const { api } = setup({
      'GET /me/notification-preferences': {
        status: 200,
        body: { ...DEFAULT_NOTIFICATION_PREFERENCES, start: { enabled: true, leadMinutes: 45 } },
      },
    });

    await expect(api.preferences()).rejects.toMatchObject({ kind: 'server' });
  });

  it('reads the channels and activates and turns off this device', async () => {
    const { server, api } = setup({
      'GET /push/config': { status: 200, body: { channels: ['android'], webPushPublicKey: null } },
      'GET /push/subscriptions/current': { status: 200, body: { active: true } },
      'POST /push/subscriptions': { status: 204 },
      'DELETE /push/subscriptions/current': { status: 204 },
    });

    await expect(api.pushConfig()).resolves.toEqual({
      channels: ['android'],
      webPushPublicKey: null,
    });
    await expect(api.deviceStatus()).resolves.toEqual({ active: true, expired: false });
    await api.subscribeDevice({ platform: 'android', token: 'fcm-token' });
    await api.unsubscribeDevice();

    expect(server.calls.map(({ route, body }) => [route, body])).toEqual([
      ['GET /push/config', undefined],
      ['GET /push/subscriptions/current', undefined],
      ['POST /push/subscriptions', { platform: 'android', token: 'fcm-token' }],
      ['DELETE /push/subscriptions/current', undefined],
    ]);
  });

  it('renews the address of this device and tells whether it is still on', async () => {
    const { server, api } = setup({
      'GET /push/subscriptions/current': { status: 200, body: { active: false, expired: true } },
      'PUT /push/subscriptions/current': { status: 200, body: { active: true } },
    });

    await expect(api.deviceStatus()).resolves.toEqual({ active: false, expired: true });
    await expect(api.renewDevice({ platform: 'android', token: 'novo' })).resolves.toBe(true);

    expect(server.calls.at(-1)).toMatchObject({
      route: 'PUT /push/subscriptions/current',
      body: { platform: 'android', token: 'novo' },
    });
  });

  it('activates a browser with the address and the keys of its subscription', async () => {
    const { server, api } = setup({
      'GET /push/config': { status: 200, body: { channels: [], webPushPublicKey: 'chave-vapid' } },
      'POST /push/subscriptions': { status: 204 },
    });
    const browser = {
      platform: 'web',
      endpoint: 'https://push.example.test/inscricao',
      keys: { p256dh: 'ponto', auth: 'segredo' },
    } as const;

    await expect(api.pushConfig()).resolves.toEqual({
      channels: [],
      webPushPublicKey: 'chave-vapid',
    });
    await api.subscribeDevice(browser);

    expect(server.calls.at(-1)?.body).toEqual(browser);
  });

  it('keeps the browser without reminders while the server does not know them', async () => {
    const { api } = setup({ 'GET /push/config': { status: 200, body: { channels: [] } } });

    await expect(api.pushConfig()).resolves.toEqual({ channels: [], webPushPublicKey: null });
  });

  it('tells when the server has no push service for the platform', async () => {
    const { api } = setup({
      'POST /push/subscriptions': {
        status: 503,
        body: { statusCode: 503, message: 'push-unavailable' },
      },
    });

    await expect(api.subscribeDevice({ platform: 'ios', token: 't' })).rejects.toMatchObject({
      message: 'push-unavailable',
    });
  });
});
