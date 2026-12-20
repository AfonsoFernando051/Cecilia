import { describe, expect, it } from 'vitest';
import type { ReminderNotice, WebPushAddress } from '../application/ports';
import { ConfiguredPushChannels, type BrowserSender } from './configured-push-channels';

const notice: ReminderNotice = {
  kind: 'setlist',
  event: { id: 'e', title: 'Missa', startsAt: new Date(0), timezone: 'America/Sao_Paulo' },
};

const browser: WebPushAddress = {
  platform: 'web',
  endpoint: 'https://fcm.googleapis.com/fcm/send/browser',
  keys: { p256dh: 'p256dh', auth: 'auth' },
};

/** O Web Push de mentira: aceita só os endereços dados e guarda o que enviaria. */
function webSender(accepted: readonly string[] = [browser.endpoint]) {
  const sent: string[] = [];
  const sender: BrowserSender = {
    publicKey: 'chave-publica-vapid',
    accepts: ({ endpoint }) => accepted.includes(endpoint),
    send: async ({ endpoint }) => {
      sent.push(endpoint);
      return 'sent';
    },
  };
  return { sent, sender };
}

describe('ConfiguredPushChannels', () => {
  it('enables only the platforms with a configured push service', () => {
    expect(new ConfiguredPushChannels({}).enabled()).toEqual([]);
    expect(new ConfiguredPushChannels({ android: { send: async () => 'sent' } }).enabled()).toEqual(
      ['android'],
    );
    expect(
      new ConfiguredPushChannels({
        android: { send: async () => 'sent' },
        web: webSender().sender,
      }).enabled(),
    ).toEqual(['android', 'web']);
  });

  it('gives the public VAPID key only with the web channel on', () => {
    expect(new ConfiguredPushChannels({}).webPushPublicKey()).toBeNull();
    expect(new ConfiguredPushChannels({ web: webSender().sender }).webPushPublicKey()).toBe(
      'chave-publica-vapid',
    );
  });

  it('hands each device to the service of its platform, with its token', async () => {
    const tokens: string[] = [];
    const channels = new ConfiguredPushChannels({
      android: {
        send: async (token) => {
          tokens.push(token);
          return 'gone';
        },
      },
    });

    expect(await channels.send({ id: 's1', platform: 'android', token: 'phone' }, notice)).toBe(
      'gone',
    );
    expect(await channels.send({ id: 's2', platform: 'ios', token: 'iphone' }, notice)).toBe(
      'failed',
    );
    expect(await channels.send({ id: 's3', ...browser }, notice)).toBe('failed');
    expect(tokens).toEqual(['phone']);
  });

  it('hands a browser to the Web Push service, with its subscription', async () => {
    const web = webSender();
    const channels = new ConfiguredPushChannels({ web: web.sender });

    expect(await channels.send({ id: 's1', ...browser }, notice)).toBe('sent');
    expect(web.sent).toEqual([browser.endpoint]);
  });

  it('accepts a browser only when the Web Push service accepts its subscription', () => {
    const channels = new ConfiguredPushChannels({ web: webSender().sender });

    expect(channels.accepts(browser)).toBe(true);
    expect(channels.accepts({ ...browser, endpoint: 'https://push.example.com/x' })).toBe(false);
    expect(new ConfiguredPushChannels({}).accepts(browser)).toBe(false);
  });

  it('accepts any token of the app, which only its push service can judge', () => {
    expect(new ConfiguredPushChannels({}).accepts({ platform: 'android', token: 'phone' })).toBe(
      true,
    );
  });
});
