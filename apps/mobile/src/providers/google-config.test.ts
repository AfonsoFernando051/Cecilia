import { readGoogleClientIds } from './google-config';

const web = 'web.apps.googleusercontent.com';
const ios = 'ios.apps.googleusercontent.com';

const read = (webClientId: string | undefined, iosClientId: string | undefined, os = 'android') =>
  readGoogleClientIds({ webClientId, iosClientId }, os);

describe('readGoogleClientIds', () => {
  it('leaves Google sign-in off when nothing is configured', () => {
    expect(read(undefined, undefined)).toBeNull();
    expect(read('', '', 'ios')).toBeNull();
  });

  it('needs only the web client ID on Android', () => {
    expect(read(web, undefined)).toEqual({ webClientId: web });
  });

  it('needs both on iOS', () => {
    expect(read(web, ios, 'ios')).toEqual({ webClientId: web, iosClientId: ios });
    expect(() => read(web, undefined, 'ios')).toThrow(/EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID/);
  });

  it('refuses half a configuration', () => {
    expect(() => read(undefined, ios, 'ios')).toThrow(/EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID/);
  });

  it('refuses a value that is not a Google client ID, without echoing it', () => {
    expect(() => read('GOCSPX-um-segredo', undefined)).toThrow(/EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID/);
    expect(() => read('GOCSPX-um-segredo', undefined)).not.toThrow(/um-segredo/);
  });
});
