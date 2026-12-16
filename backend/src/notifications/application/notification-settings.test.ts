import { DEFAULT_NOTIFICATION_PREFERENCES } from '@missa/domain';
import { describe, expect, it } from 'vitest';
import { InMemoryPreferences } from './fakes';
import { NotificationSettings } from './notification-settings';

const chosen = {
  setlist: { enabled: false, leadDays: 7, repeatHours: null },
  start: { enabled: true, leadMinutes: 15 },
} as const;

describe('NotificationSettings', () => {
  it('gives the defaults to someone who never changed them', async () => {
    const settings = new NotificationSettings(new InMemoryPreferences());

    expect(await settings.of('ana')).toEqual(DEFAULT_NOTIFICATION_PREFERENCES);
  });

  it('keeps the choices for the whole account', async () => {
    const preferences = new InMemoryPreferences();
    const settings = new NotificationSettings(preferences);

    expect(await settings.change('ana', chosen)).toEqual(chosen);

    expect(await settings.of('ana')).toEqual(chosen);
    expect(await settings.of('bruno')).toEqual(DEFAULT_NOTIFICATION_PREFERENCES);
  });
});
