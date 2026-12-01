import { describe, expect, it } from 'vitest';
import { cssVariables, themeStylesheet } from './css';
import { themes } from './themes';

describe('cssVariables', () => {
  it('maps every color token to a prefixed kebab-case custom property', () => {
    const variables = cssVariables(themes.light);

    expect(variables['--mm-primary']).toBe('#243B32');
    expect(variables['--mm-muted-foreground']).toBe('#5B6660');
    expect(variables['--mm-key-changed-foreground']).toBe('#6F5421');
    expect(Object.keys(variables)).toHaveLength(Object.keys(themes.light).length);
  });
});

describe('themeStylesheet', () => {
  const css = themeStylesheet();
  const block = (selector: string) => new RegExp(`${selector}\\{([^}]*)\\}`).exec(css)?.[1];

  it('declares light on :root and .light, and dark on .dark, so any container can opt in', () => {
    expect(block(':root,\\.light')).toContain('--mm-primary:#243B32;');
    expect(block('\\.dark')).toContain(`--mm-primary:${themes.dark.primary};`);
  });

  it('tells the browser which color scheme each theme uses', () => {
    expect(css).toContain('color-scheme:light');
    expect(css).toContain('color-scheme:dark');
  });
});
