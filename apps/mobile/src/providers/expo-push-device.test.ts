import type { PushConfig } from '@missa/api-client';
import { interfaceMessages } from '@missa/i18n';
import { Linking } from 'react-native';
import {
  AndroidImportance,
  getDevicePushTokenAsync,
  NOTIFICATION_PERMISSIONS,
  notificationsDevice,
  openedByNotification,
  requestPermissionsAsync,
  setNotificationChannelAsync,
  setNotificationHandler,
  tapNotification,
} from '../test/expo-notifications-mock';
import { createExpoPushDevice } from './expo-push-device';

const config: PushConfig = { channels: ['android'], webPushPublicKey: null };

const open = (os: 'android' | 'ios' = 'android') =>
  createExpoPushDevice({ os, messages: interfaceMessages });

describe('createExpoPushDevice, when the person activates it (BR45)', () => {
  it('gives the token of an allowed device without asking again', async () => {
    const device = open();

    await expect(device.register(config)).resolves.toEqual({
      ok: true,
      subscription: { platform: 'android', token: 'token-fcm-do-aparelho' },
    });
    expect(requestPermissionsAsync).not.toHaveBeenCalled();
  });

  it('creates the reminders channel before the system asks, which Android 13 requires', async () => {
    notificationsDevice.permission = NOTIFICATION_PERMISSIONS.unanswered;
    const order: string[] = [];
    setNotificationChannelAsync.mockImplementationOnce(async () => {
      order.push('channel');
      return null;
    });
    requestPermissionsAsync.mockImplementationOnce(async () => {
      order.push('ask');
      return NOTIFICATION_PERMISSIONS.granted;
    });

    await open().register(config);

    expect(order).toEqual(['channel', 'ask']);
    expect(setNotificationChannelAsync).toHaveBeenCalledWith('reminders', {
      name: 'Lembretes',
      importance: AndroidImportance.HIGH,
    });
  });

  it('asks the system once and gives the token when the person allows', async () => {
    notificationsDevice.permission = NOTIFICATION_PERMISSIONS.unanswered;

    const result = await open().register(config);

    expect(requestPermissionsAsync).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      ok: true,
      subscription: { platform: 'android', token: 'token-fcm-do-aparelho' },
    });
  });

  it('says the person refused, and still lets them try again', async () => {
    notificationsDevice.permission = NOTIFICATION_PERMISSIONS.unanswered;
    notificationsDevice.answer = NOTIFICATION_PERMISSIONS.denied;

    await expect(open().register(config)).resolves.toEqual({ ok: false, failure: 'denied' });
    expect(getDevicePushTokenAsync).not.toHaveBeenCalled();
  });

  it('says the system no longer asks, without opening a dialog that would not appear', async () => {
    notificationsDevice.permission = NOTIFICATION_PERMISSIONS.blocked;

    await expect(open().register(config)).resolves.toEqual({ ok: false, failure: 'blocked' });
    expect(requestPermissionsAsync).not.toHaveBeenCalled();
  });

  it('says the device cannot receive when the token is not a string', async () => {
    getDevicePushTokenAsync.mockResolvedValueOnce({
      type: 'android',
      data: { endpoint: 'x' },
    } as never);

    await expect(open().register(config)).resolves.toEqual({ ok: false, failure: 'unsupported' });
  });

  it('says the device cannot receive when the system gives no token', async () => {
    notificationsDevice.tokenError = new Error('SERVICE_NOT_AVAILABLE');

    await expect(open().register(config)).resolves.toEqual({ ok: false, failure: 'unsupported' });
  });

  it('names its service: FCM on Android, APNs on iOS', () => {
    expect(open('android').platform).toBe('android');
    expect(open('ios').platform).toBe('ios');
  });

  it('opens the settings of the app', async () => {
    await open().openSettings?.();

    expect(Linking.openSettings).toHaveBeenCalled();
  });
});

describe('createExpoPushDevice, when the app opens', () => {
  it('gives the token without asking, and keeps the channel in place', async () => {
    await expect(open().currentSubscription(config, { expired: false })).resolves.toEqual({
      platform: 'android',
      token: 'token-fcm-do-aparelho',
    });
    expect(requestPermissionsAsync).not.toHaveBeenCalled();
    expect(setNotificationChannelAsync).toHaveBeenCalled();
  });

  it('gives no token once the permission was withdrawn in the settings', async () => {
    notificationsDevice.permission = NOTIFICATION_PERMISSIONS.denied;

    await expect(open().currentSubscription(config, { expired: false })).resolves.toBeNull();
    expect(requestPermissionsAsync).not.toHaveBeenCalled();
  });

  it('fails, instead of saying there is no permission, when the system gives no token', async () => {
    notificationsDevice.tokenError = new Error('SERVICE_NOT_AVAILABLE');

    await expect(open().currentSubscription(config, { expired: false })).rejects.toThrow(
      'SERVICE_NOT_AVAILABLE',
    );
  });

  it('shows a reminder that arrives while the app is open', async () => {
    open();
    const [[handler]] = setNotificationHandler.mock.calls as [
      [{ handleNotification: () => Promise<Record<string, boolean>> }],
    ];

    await expect(handler.handleNotification()).resolves.toMatchObject({
      shouldShowBanner: true,
      shouldShowList: true,
    });
  });
});

describe('createExpoPushDevice, when the person taps a reminder (BR45)', () => {
  it('tells the event of the reminder tapped while the app runs', () => {
    const opened: string[] = [];
    open().onOpenEvent((eventId) => opened.push(eventId));

    tapNotification({ eventId: 'evento-1', kind: 'start' });

    expect(opened).toEqual(['evento-1']);
  });

  it('tells the event of the reminder that opened the app, only once', async () => {
    openedByNotification({ eventId: 'evento-2', kind: 'setlist' });
    const device = open();
    const opened: string[] = [];

    device.onOpenEvent((eventId) => opened.push(eventId));
    await new Promise(setImmediate);
    device.onOpenEvent((eventId) => opened.push(`de novo ${eventId}`));
    await new Promise(setImmediate);

    expect(opened).toEqual(['evento-2']);
  });

  it('leaves the event that opened the app to the next listener when the first one is cancelled', async () => {
    openedByNotification({ eventId: 'evento-2', kind: 'setlist' });
    const device = open();
    const opened: string[] = [];

    // Como o React em desenvolvimento, que monta, desmonta e monta de novo o efeito.
    device.onOpenEvent((eventId) => opened.push(`primeiro ${eventId}`))();
    device.onOpenEvent((eventId) => opened.push(eventId));
    await new Promise(setImmediate);

    expect(opened).toEqual(['evento-2']);
  });

  it('ignores a notification without an event, or an action other than the tap', () => {
    const opened: string[] = [];
    open().onOpenEvent((eventId) => opened.push(eventId));

    tapNotification(null);
    tapNotification({ eventId: 42 });
    tapNotification({ eventId: 'evento-1' }, 'outra-acao');

    expect(opened).toEqual([]);
  });

  it('tells apart a notice of new accounts, which has no event (BR85)', async () => {
    openedByNotification({ kind: 'signup' });
    const device = open();
    const opened: string[] = [];
    device.onOpenEvent((eventId) => opened.push(eventId));
    device.onOpenAccounts?.(() => opened.push('contas'));
    await new Promise(setImmediate);
    expect(opened).toEqual(['contas']);

    tapNotification({ kind: 'signup' });
    tapNotification({ eventId: 'evento-1', kind: 'start' });

    expect(opened).toEqual(['contas', 'contas', 'evento-1']);
  });

  it('stops telling once cancelled', () => {
    const opened: string[] = [];
    const stop = open().onOpenEvent((eventId) => opened.push(eventId));

    stop();
    tapNotification({ eventId: 'evento-1' });

    expect(opened).toEqual([]);
  });
});
