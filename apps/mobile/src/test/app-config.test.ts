const appConfig = require('../../app.config.cjs');

const VARIABLE = 'EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID';

function googlePlugin(iosClientId: string | undefined) {
  const original = process.env;
  const env = { ...original };
  if (iosClientId === undefined) Reflect.deleteProperty(env, VARIABLE);
  else env[VARIABLE] = iosClientId;
  process.env = env;
  try {
    const { plugins } = appConfig({ config: { plugins: ['expo-router'] } });
    expect(plugins[0]).toBe('expo-router');
    return plugins.find(
      (plugin: unknown) =>
        Array.isArray(plugin) && plugin[0] === 'react-native-nitro-google-signin',
    );
  } finally {
    process.env = original;
  }
}

describe('app.config', () => {
  it('registers the iOS URL scheme of the configured client ID', () => {
    expect(googlePlugin('123-abc.apps.googleusercontent.com')?.[1]).toEqual({
      iosUrlScheme: 'com.googleusercontent.apps.123-abc',
    });
  });

  it('keeps the native setup of the library when Google sign-in is not configured', () => {
    expect(googlePlugin(undefined)?.[1]).toEqual({
      iosUrlScheme: 'com.googleusercontent.apps.nao-configurado',
    });
  });
});

describe('app.json identifiers', () => {
  const { expo } = require('../../app.json') as {
    expo: { android?: { package?: string }; ios?: { bundleIdentifier?: string } };
  };

  it('names the Android package and the iOS bundle, which Google checks (ADR-029)', () => {
    expect(expo.android?.package).toBe('br.com.missamusica');
    expect(expo.ios?.bundleIdentifier).toBe('br.com.missamusica');
  });
});
