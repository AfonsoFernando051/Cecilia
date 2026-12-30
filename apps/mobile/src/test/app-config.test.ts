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

describe('app.config of the store build (BR83)', () => {
  const VARIABLE_OF_STORE = 'CECILIA_STORE_BUILD';
  const original = process.env[VARIABLE_OF_STORE];
  afterEach(() => {
    if (original === undefined) Reflect.deleteProperty(process.env, VARIABLE_OF_STORE);
    else process.env[VARIABLE_OF_STORE] = original;
  });

  it.each([
    ['1', true],
    ['', false],
  ])('records in the app whether it goes to the store: "%s"', (value, storeBuild) => {
    process.env[VARIABLE_OF_STORE] = value;
    expect(appConfig({ config: { extra: { kept: 1 } } }).extra).toEqual({ kept: 1, storeBuild });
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
        'A Cecília usa o microfone no afinador e no Treino vocal para reconhecer as notas do instrumento ou da voz. O som é analisado no aparelho e nunca é gravado nem enviado.',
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

  it('opens the invitations and the shared repertoire links in the app', () => {
    expect(linkPaths('https://cecilia.app.br')).toEqual([
      'cecilia.app.br/invite',
      'cecilia.app.br/event-invite',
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

describe('store candidates', () => {
  const { expo } = require('../../app.json');

  it('keeps a shared explicit version and increments the build after APK 1', () => {
    expect(expo.version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(expo.android.versionCode).toBeGreaterThan(1);
    expect(expo.ios.buildNumber).toBe(String(expo.android.versionCode));
  });

  it('omits overlay, legacy file and biometric permissions only for store builds', () => {
    const original = process.env;
    try {
      process.env = {
        ...original,
        CECILIA_STORE_BUILD: '1',
        EXPO_PUBLIC_INVITATION_ORIGIN: 'https://example.test',
      };
      const { android } = appConfig({ config: expo });
      expect(android.blockedPermissions).toEqual(
        expect.arrayContaining([
          'android.permission.MODIFY_AUDIO_SETTINGS',
          'android.permission.SYSTEM_ALERT_WINDOW',
          'android.permission.READ_EXTERNAL_STORAGE',
          'android.permission.WRITE_EXTERNAL_STORAGE',
          'android.permission.USE_BIOMETRIC',
          'android.permission.USE_FINGERPRINT',
        ]),
      );
      expect(android.intentFilters[0].data[0].host).toBe('example.test');
      expect(android.blockedPermissions).not.toContain('android.permission.RECORD_AUDIO');
    } finally {
      process.env = original;
    }
  });
});

it('leaves the store bundle unsigned for an external upload key and preserves debug builds', () => {
  const { unsignedRelease } = require('../../store-signing-plugin.cjs');
  const gradle =
    'debug {\n signingConfig signingConfigs.debug\n}\nrelease {\n signingConfig signingConfigs.debug\n}';
  const result = unsignedRelease(gradle);
  expect(result).toBe(
    'debug {\n signingConfig signingConfigs.debug\n}\nrelease {\n signingConfig null\n}',
  );
  expect(unsignedRelease(result)).toBe(result);
  expect(() => unsignedRelease('release {}')).toThrow(/assinatura/);
});
