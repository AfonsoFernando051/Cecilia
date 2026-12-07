import { describe, expect, it } from 'vitest';
import { cssVariables, themeStylesheet } from './css';
import { themes } from './themes';

describe('cssVariables', () => {
  it('maps every color token to a prefixed kebab-case custom property', () => {
    const variables = cssVariables(themes.classic.light);

    expect(variables['--mm-primary']).toBe('#243B32');
    expect(variables['--mm-muted-foreground']).toBe('#5B6660');
    expect(variables['--mm-key-changed-foreground']).toBe('#6F5421');
    expect(Object.keys(variables)).toHaveLength(Object.keys(themes.classic.light).length);
  });
});

describe('themeStylesheet', () => {
  const css = themeStylesheet();
  /** Declarações da regra cujo seletor é exatamente o informado. */
  const block = (selector: string) =>
    css
      .split('\n')
      .find((rule) => rule.startsWith(`${selector}{`))
      ?.slice(selector.length);

  it('declares the default palette on :root and .light, and its dark mode on .dark', () => {
    expect(block(':root,.light')).toContain(`--mm-primary:${themes.orange.light.primary};`);
    expect(block('.dark')).toContain(`--mm-primary:${themes.orange.dark.primary};`);
  });

  it.each(['green', 'teal', 'classic'] as const)(
    'lets data-palette="%s" on the page win over the default, in any light or dark container',
    (name) => {
      const root = `[data-palette="${name}"]`;

      expect(block(`${root},${root} .light`)).toContain(
        `--mm-primary:${themes[name].light.primary};`,
      );
      expect(block(`${root}.dark,${root} .dark`)).toContain(
        `--mm-primary:${themes[name].dark.primary};`,
      );
    },
  );

  it('tells the browser which color scheme each theme uses', () => {
    expect(block(':root,.light')).toContain('color-scheme:light;');
    expect(block('.dark')).toContain('color-scheme:dark;');
  });
});
