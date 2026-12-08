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
