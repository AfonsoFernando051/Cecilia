import { describe, expect, it } from 'vitest';
import { knownWebPushServices, webPushServicesAt } from './web-push-services';

describe('knownWebPushServices', () => {
  it.each([
    [
      'Chrome, Edge on Android, Opera, Samsung Internet',
      'https://fcm.googleapis.com/fcm/send/abc:APA91b',
    ],
    ['Firefox', 'https://updates.push.services.mozilla.com/wpush/v2/gAAAAA'],
    ['Edge on Windows', 'https://wns2-par02p.notify.windows.com/w/?token=BQYAAAD'],
    ['Safari', 'https://web.push.apple.com/QGuQyavXutnMH'],
    ['the explicit default port', 'https://fcm.googleapis.com:443/fcm/send/abc'],
  ])('accepts the push service of %s', (_browser, endpoint) => {
    expect(knownWebPushServices.allows(endpoint)).toBe(true);
  });

  it.each([
    ['plain HTTP', 'http://fcm.googleapis.com/fcm/send/abc'],
    ['another port', 'https://fcm.googleapis.com:8443/fcm/send/abc'],
    ['an unknown host', 'https://push.example.com/abc'],
    ['an IP address', 'https://142.250.0.95/fcm/send/abc'],
    ['an IPv6 address', 'https://[2607:f8b0::5f]/fcm/send/abc'],
    ['a look-alike host', 'https://fcm.googleapis.com.attacker.test/abc'],
    ['a suffix without the dot', 'https://evilpush.apple.com/abc'],
    ['the bare domain of a wildcard', 'https://push.apple.com/abc'],
    ['a trailing dot', 'https://fcm.googleapis.com./fcm/send/abc'],
    ['credentials before the host', 'https://fcm.googleapis.com@attacker.test/abc'],
    ['credentials on a known host', 'https://user:secret@fcm.googleapis.com/abc'],
    ['a backslash trick', 'https://attacker.test\\@fcm.googleapis.com/abc'],
    ['a fragment', 'https://fcm.googleapis.com/fcm/send/abc#x'],
    [
      'the address Chrome gives to a removed subscription',
      'https://permanently-removed.invalid/fcm/send/abc',
    ],
    ['the legacy GCM host, shut down in 2019', 'https://android.googleapis.com/gcm/send/abc'],
    ['something that is not a URL', 'fcm.googleapis.com/fcm/send/abc'],
    ['a URL over 2048 characters', `https://fcm.googleapis.com/fcm/send/${'a'.repeat(2048)}`],
  ])('refuses %s', (_case, endpoint) => {
    expect(knownWebPushServices.allows(endpoint)).toBe(false);
  });
});

describe('webPushServicesAt', () => {
  it('accepts only the exact origins a test gives, such as a local push service', () => {
    const local = webPushServicesAt(['http://127.0.0.1:4100']);

    expect(local.allows('http://127.0.0.1:4100/push/abc')).toBe(true);
    expect(local.allows('http://127.0.0.1:4101/push/abc')).toBe(false);
    expect(local.allows('https://fcm.googleapis.com/fcm/send/abc')).toBe(false);
    expect(local.allows('http://user@127.0.0.1:4100/push/abc')).toBe(false);
  });
});
