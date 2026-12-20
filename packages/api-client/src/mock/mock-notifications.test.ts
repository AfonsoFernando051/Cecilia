import { DEFAULT_NOTIFICATION_PREFERENCES } from '@missa/domain';
import { beforeEach, describe, expect, it } from 'vitest';
import type { ApiClient } from '../ports';
import { createMockApiClient } from './create-mock-api-client';

const now = () => new Date('2026-11-30T12:00:00.000Z');
let api: ApiClient;

beforeEach(async () => {
  api = createMockApiClient({ latencyMs: 0, now }).client;
  await api.session.signIn({ email: 'ana@exemplo.invalid', password: 'qualquer' });
});

describe('notifications in the demonstration', () => {
  it('keeps the preferences of the account, starting from the defaults', async () => {
    const chosen = {
      ...DEFAULT_NOTIFICATION_PREFERENCES,
      start: { enabled: true, leadMinutes: 30 },
    } as const;

    expect(await api.notifications.preferences()).toEqual(DEFAULT_NOTIFICATION_PREFERENCES);
    expect(await api.notifications.changePreferences(chosen)).toEqual(chosen);
    expect(await api.notifications.preferences()).toEqual(chosen);
  });

  it('has no push service: a device cannot be activated', async () => {
    expect(await api.notifications.pushConfig()).toEqual({
      channels: [],
      webPushPublicKey: null,
    });
    expect(await api.notifications.deviceStatus()).toEqual({ active: false, expired: false });
    expect(await api.notifications.renewDevice({ platform: 'android', token: 't' })).toBe(false);
    await expect(
      api.notifications.subscribeDevice({ platform: 'android', token: 't' }),
    ).rejects.toMatchObject({ message: 'push-unavailable' });
    await expect(api.notifications.unsubscribeDevice()).resolves.toBeUndefined();
  });

  it('requires a session', async () => {
    await api.session.signOut();

    await expect(api.notifications.preferences()).rejects.toMatchObject({ kind: 'unauthorized' });
  });
});
