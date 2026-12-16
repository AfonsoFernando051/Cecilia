import { describe, expect, it } from 'vitest';
import type { ReminderNotice } from '../application/ports';
import { ConfiguredPushChannels } from './configured-push-channels';

const notice: ReminderNotice = {
  kind: 'setlist',
  event: { id: 'e', title: 'Missa', startsAt: new Date(0), timezone: 'America/Sao_Paulo' },
};

describe('ConfiguredPushChannels', () => {
  it('enables only the platforms with a configured push service', () => {
    expect(new ConfiguredPushChannels({}).enabled()).toEqual([]);
    expect(new ConfiguredPushChannels({ android: { send: async () => 'sent' } }).enabled()).toEqual(
      ['android'],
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
    expect(tokens).toEqual(['phone']);
  });
});
