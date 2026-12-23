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
    expect(block(':root,.light')).toContain(`--mm-primary:${themes.cecilia.light.primary};`);
    expect(block('.dark')).toContain(`--mm-primary:${themes.cecilia.dark.primary};`);
  });

  it.each(['orange', 'green', 'teal', 'classic'] as const)(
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

  it('lets a container fix the default palette, as the sign-in screens do, over the chosen one', () => {
    const root = '[data-palette="cecilia"]';
    const css = themeStylesheet();

    expect(block(`${root},${root} .light`)).toContain(
      `--mm-primary:${themes.cecilia.light.primary};`,
    );
    expect(block(`${root}.dark,.dark ${root},${root} .dark`)).toContain(
      `--mm-primary:${themes.cecilia.dark.primary};`,
    );
    // Depois das outras paletas: num container, a regra que o alcança direto vale sobre a herdada.
    expect(css.lastIndexOf(root)).toBeGreaterThan(css.lastIndexOf('[data-palette="teal"]'));
  });

  it('tells the browser which color scheme each theme uses', () => {
    expect(block(':root,.light')).toContain('color-scheme:light;');
    expect(block('.dark')).toContain('color-scheme:dark;');
  });

  it.each([
    ['cecilia', ':root'],
    ['orange', '[data-palette="orange"]'],
    ['green', '[data-palette="green"]'],
    ['teal', '[data-palette="teal"]'],
    ['classic', '[data-palette="classic"]'],
  ] as const)(
    'makes the %s page follow a full-screen container that fixes light or dark',
    (name, root) => {
      for (const scheme of ['light', 'dark'] as const) {
        // `!important` vence o `color-scheme` que o next-themes põe no `style` do `<html>`.
        expect(block(`${root}:has([data-canvas="${scheme}"])`)).toBe(
          `{background-color:${themes[name][scheme].background};color-scheme:${scheme}!important;}`,
        );
      }
    },
  );
});
