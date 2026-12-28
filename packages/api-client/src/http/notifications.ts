import {
  SETLIST_LEAD_DAYS,
  SETLIST_REPEAT_HOURS,
  START_LEAD_MINUTES,
  type NotificationPreferences,
} from '@missa/domain';
import { ApiError } from '../errors';
import type { NativePushPlatform, NotificationsApi, PushConfig } from '../ports';
import { expectStatus, requester, type Send } from './http';
import { flag, listOf, oneOf, optional, record, text } from './responses';

const PLATFORMS: readonly NativePushPlatform[] = ['android', 'ios'];

/** Um número (ou nulo) de uma lista fechada; fora dela, a resposta é inesperada. */
function optionOf<Option extends number | null>(
  options: readonly Option[],
  value: unknown,
): Option {
  const found = options.find((option) => option === value);
  if (found === undefined) throw new ApiError('server', 'unexpected_response');
  return found;
}

function parsePreferences(value: unknown): NotificationPreferences {
  const preferences = record(value);
  const setlist = record(preferences.setlist);
  const start = record(preferences.start);
  return {
    setlist: {
      enabled: flag(setlist.enabled),
      leadDays: optionOf(SETLIST_LEAD_DAYS, setlist.leadDays),
      repeatHours: optionOf(SETLIST_REPEAT_HOURS, setlist.repeatHours),
    },
    start: {
      enabled: flag(start.enabled),
      leadMinutes: optionOf(START_LEAD_MINUTES, start.leadMinutes),
    },
    // Um servidor anterior à escala não a manda; vale o padrão, ligado.
    roster: {
      enabled: preferences.roster === undefined || flag(record(preferences.roster).enabled),
    },
  };
}

function parseConfig(value: unknown): PushConfig {
  const { channels, webPushPublicKey } = record(value);
  return {
    channels: listOf((channel) => oneOf(PLATFORMS, channel))(channels),
    // Um servidor anterior ao Web Push não manda a chave.
    webPushPublicKey: optional(text)(webPushPublicKey),
  };
}

/** Os avisos por push no modo real (ADR-044). */
export function createHttpNotificationsApi(send: Send): NotificationsApi {
  const request = requester(send);
  return {
    preferences: () => request('/me/notification-preferences', parsePreferences),
    changePreferences: (preferences) =>
      request('/me/notification-preferences', parsePreferences, {
        method: 'PUT',
        body: preferences,
      }),
    pushConfig: () => request('/push/config', parseConfig),
    async subscribeDevice(subscription) {
      const sent = await send('/push/subscriptions', { method: 'POST', body: subscription });
      expectStatus(sent, 204);
    },
    renewDevice: (subscription) =>
      request('/push/subscriptions/current', (body) => flag(record(body).active), {
        method: 'PUT',
        body: subscription,
      }),
    deviceStatus: () =>
      request('/push/subscriptions/current', (body) => {
        const { active, expired } = record(body);
        // Um servidor anterior à renovação não manda `expired`.
        return { active: flag(active), expired: optional(flag)(expired) ?? false };
      }),
    async unsubscribeDevice() {
      expectStatus(await send('/push/subscriptions/current', { method: 'DELETE' }), 204);
    },
  };
}
