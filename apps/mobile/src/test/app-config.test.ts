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
    expo: {
      android?: { package?: string; googleServicesFile?: string };
      ios?: { bundleIdentifier?: string };
    };
  };

  it('names the Android package and the iOS bundle after the product, which Google checks (ADR-029)', () => {
    expect(expo.android?.package).toBe('br.com.cecilia');
    expect(expo.ios?.bundleIdentifier).toBe('br.com.cecilia');
  });

  it('takes the Firebase file of the Android app, which the push reminders need (ADR-044)', () => {
    // O arquivo fica fora do git: o repositório é público (DEM-081).
    expect(expo.android?.googleServicesFile).toBe('./google-services.json');
  });
});

describe('app.json and the microphone of the tuner (ADR-033, BR26)', () => {
  const { expo } = require('../../app.json') as {
    expo: { plugins: unknown[]; android?: { blockedPermissions?: string[] } };
  };
  const audio = expo.plugins.find(
    (plugin): plugin is [string, unknown] => Array.isArray(plugin) && plugin[0] === 'expo-audio',
  );

  it('asks for the microphone in Portuguese, saying what for, and never in the background', () => {
    expect(audio?.[1]).toEqual({
      microphonePermission:
        'A Cecília usa o microfone só no afinador, para reconhecer a nota do seu instrumento. O som é analisado no aparelho e nunca é gravado nem enviado.',
      recordAudioAndroid: true,
      enableBackgroundRecording: false,
      enableBackgroundPlayback: false,
    });
  });

  it('leaves out of Android the audio settings permission that the library declares', () => {
    expect(expo.android?.blockedPermissions).toEqual(['android.permission.MODIFY_AUDIO_SETTINGS']);
  });
});

describe('app.json and the push reminders (ADR-044)', () => {
  const { expo } = require('../../app.json') as { expo: { plugins: unknown[] } };
  const notifications = expo.plugins.find(
    (plugin): plugin is [string, Record<string, unknown>] =>
      Array.isArray(plugin) && plugin[0] === 'expo-notifications',
  );

  it('falls back to the channel the server names, so a reminder never lands in another one', () => {
    expect(notifications?.[1].defaultChannel).toBe('reminders');
  });

  it('draws the reminders with a white silhouette, as Android requires', () => {
    expect(notifications?.[1].icon).toBe('./assets/notification-icon.png');
  });
});

describe('app links (BR40)', () => {
  function linkPaths(origin: string | undefined) {
    const original = process.env;
    const env = { ...original };
    Reflect.deleteProperty(env, 'EXPO_PUBLIC_API_URL');
    if (origin === undefined) Reflect.deleteProperty(env, 'EXPO_PUBLIC_INVITATION_ORIGIN');
    else env.EXPO_PUBLIC_INVITATION_ORIGIN = origin;
    process.env = env;
    try {
      const { android } = appConfig({ config: { plugins: [] } }) as {
        android?: { intentFilters?: { data: { host: string; path: string }[] }[] };
      };
      return (android?.intentFilters ?? []).flatMap((filter) =>
        filter.data.map(({ host, path }) => `${host}${path}`),
      );
    } finally {
      process.env = original;
    }
  }

  it('opens the invitation and the shared repertoire links in the app', () => {
    expect(linkPaths('https://cecilia.app.br')).toEqual([
      'cecilia.app.br/invite',
      'cecilia.app.br/shared-setlist',
    ]);
  });

  it('declares no link without an https origin', () => {
    expect(linkPaths(undefined)).toEqual([]);
  });
});

it('keeps secure storage without declaring unused Face ID access', () => {
  const { expo } = require('../../app.json') as { expo: { plugins: unknown[] } };
  expect(expo.plugins).toContainEqual(['expo-secure-store', { faceIDPermission: false }]);
});
