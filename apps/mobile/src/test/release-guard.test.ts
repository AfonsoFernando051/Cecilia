const { assertReleaseUsesRealApi } = require('../../release-guard.cjs');

/** Como o Gradle e o Xcode chamam o empacotador. */
const bundling = (...dev: string[]) => [
  'node',
  'cli',
  'export:embed',
  '--platform',
  'android',
  ...dev,
];

describe('release build guard', () => {
  it.each([
    ['unset', undefined],
    ['empty', ''],
    ['demo', 'demo'],
    ['misspelled', 'Real'],
  ])('refuses a release bundle with the mode %s', (_case, mode) => {
    const env = { EXPO_PUBLIC_API_MODE: mode };

    expect(() => assertReleaseUsesRealApi(bundling('--dev', 'false'), env)).toThrow(
      /EXPO_PUBLIC_API_MODE=real/,
    );
    expect(() => assertReleaseUsesRealApi(bundling('--dev=false'), env)).toThrow(
      /EXPO_PUBLIC_API_MODE=real/,
    );
  });

  it('accepts a release bundle in real mode', () => {
    expect(() =>
      assertReleaseUsesRealApi(bundling('--dev', 'false'), { EXPO_PUBLIC_API_MODE: 'real' }),
    ).not.toThrow();
  });

  it.each([
    ['a development bundle', bundling('--dev', 'true')],
    ['a bundle without the flag, which is a development one', bundling()],
    ['the development server', ['node', 'cli', 'start', '--no-dev']],
    ['the export that CI uses to check the app', ['node', 'cli', 'export', '--platform', 'all']],
  ])('leaves %s free to run the demonstration', (_case, argv) => {
    expect(() => assertReleaseUsesRealApi(argv, {})).not.toThrow();
  });
});

describe('optional Google sign-in in iOS releases', () => {
  const web = { EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: '123-web.apps.googleusercontent.com' };
  const ios = { EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID: '123-ios.apps.googleusercontent.com' };
  const release = (env: Record<string, string>, args = ['--platform', 'ios']) =>
    assertReleaseUsesRealApi(['export:embed', ...args, '--dev=false'], {
      EXPO_PUBLIC_API_MODE: 'real',
      ...env,
    });

  it('allows email only, a complete pair and the Android web ID alone', () => {
    expect(() => release({})).not.toThrow();
    expect(() => release({ ...web, ...ios })).not.toThrow();
    expect(() => release(web, ['--platform', 'android'])).not.toThrow();
  });

  it.each([web, ios, { ...web, EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID: 'secret' }])(
    'rejects incomplete iOS settings before embedding the bundle',
    (env) => {
      expect(() => release(env)).toThrow(/EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID/);
      expect(() => release(env, ['--platform=ios'])).toThrow(/EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID/);
      expect(() => release(env)).not.toThrow(/secret/);
    },
  );
});
