import { describe, expect, it } from 'vitest';
import { cssVariables, themeStylesheet } from './css';
import { themes } from './themes';

describe('cssVariables', () => {
  it('maps every color token to a kebab-case custom property', () => {
    const variables = cssVariables(themes.light);

    expect(variables['--color-primary']).toBe('#14243D');
    expect(variables['--color-text-muted']).toBe('#596579');
    expect(variables['--color-primary-foreground']).toBe('#FFFFFF');
    expect(Object.keys(variables)).toHaveLength(Object.keys(themes.light).length);
  });
});

describe('themeStylesheet', () => {
  it('declares the light theme on :root and the dark theme on .dark', () => {
    const css = themeStylesheet();
    const block = (selector: string) => new RegExp(`${selector}\\{([^}]*)\\}`).exec(css)?.[1];

    expect(block(':root')).toContain('--color-primary:#14243D;');
    expect(block('\\.dark')).toContain(`--color-primary:${themes.dark.primary};`);
  });

  it('tells the browser which color scheme each theme uses', () => {
    const css = themeStylesheet();

    expect(css).toContain('color-scheme:light');
    expect(css).toContain('color-scheme:dark');
  });
});
