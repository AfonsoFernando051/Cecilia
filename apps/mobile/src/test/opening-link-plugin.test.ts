const { keepOpeningLink, withOpeningLink } = require('../../opening-link-plugin.cjs');
const completeAppConfig = require('../../app.config.cjs');

// O que o `expo prebuild` gera, reduzido ao que importa.
const GENERATED_ACTIVITY = `package br.com.cecilia

import android.os.Build
import android.os.Bundle

import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate

class MainActivity : ReactActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    setTheme(R.style.AppTheme);
    super.onCreate(null)
  }

  override fun getMainComponentName(): String = "main"
}
`;

type MainActivityMod = (config: {
  modRequest: { platform: string; modName: string };
  modResults: { language: string; contents: string };
}) => Promise<{ modResults: { contents: string } }>;

function runOnMainActivity(language: string, contents: string) {
  const config = withOpeningLink({ name: 'Cecília', slug: 'missa-musica' }) as {
    mods: { android: { mainActivity: MainActivityMod } };
  };
  return config.mods.android.mainActivity({
    modRequest: { platform: 'android', modName: 'mainActivity' },
    modResults: { language, contents },
  });
}

describe('the link that brings the app back after Android ended it (DEM-082)', () => {
  it('keeps the link where Linking.getInitialURL looks, since React Native drops it before JS is ready', () => {
    const source = keepOpeningLink(GENERATED_ACTIVITY);

    expect(source).toMatch(
      /override fun onNewIntent\(intent: Intent\) \{\s*setIntent\(intent\)\s*super\.onNewIntent\(intent\)\s*\}/,
    );
    expect(source).toContain('\nimport android.content.Intent\n');
    expect(source).toContain('override fun getMainComponentName(): String = "main"');
  });

  it('changes the activity only once, however many times the prebuild runs', () => {
    const once = keepOpeningLink(GENERATED_ACTIVITY);

    expect(keepOpeningLink(once)).toBe(once);
  });

  it('stops the build instead of writing a second onNewIntent', () => {
    const source = GENERATED_ACTIVITY.replace(
      'class MainActivity : ReactActivity() {\n',
      'class MainActivity : ReactActivity() {\n  override fun onNewIntent(intent: Intent) {\n    super.onNewIntent(intent)\n  }\n',
    );

    expect(() => keepOpeningLink(source)).toThrow(/onNewIntent/);
  });

  it('stops the build when the activity it changes is not there', () => {
    expect(() => keepOpeningLink('package br.com.cecilia\n\nclass Other {}\n')).toThrow(
      /MainActivity/,
    );
  });

  it('changes the Kotlin activity during the prebuild', async () => {
    const { modResults } = await runOnMainActivity('kt', GENERATED_ACTIVITY);

    expect(modResults.contents).toBe(keepOpeningLink(GENERATED_ACTIVITY));
  });

  it('stops the build when the activity is not Kotlin', async () => {
    await expect(runOnMainActivity('java', 'class MainActivity {}')).rejects.toThrow(/Kotlin/);
  });

  it('is part of the app configuration', () => {
    const { plugins } = completeAppConfig({ config: { plugins: [] } });

    expect(plugins).toContain(withOpeningLink);
  });
});
