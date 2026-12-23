import { defaultPaletteName, paletteNames, themes, type Palette, type ThemeName } from './themes';

const toKebabCase = (token: string) =>
  token.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

/** Converte uma paleta em custom properties `--mm-*` (prefixo evita colisão com Tailwind e shadcn). */
export function cssVariables(palette: Palette): Record<string, string> {
  return Object.fromEntries(
    Object.entries(palette).map(([token, value]) => [`--mm-${toKebabCase(token)}`, value]),
  );
}

const rule = (selector: string, palette: Palette, scheme: ThemeName) => {
  const declarations = Object.entries(cssVariables(palette))
    .map(([name, value]) => `${name}:${value};`)
    .join('');
  return `${selector}{${declarations}color-scheme:${scheme};}`;
};

/**
 * A página atrás de um container de tela cheia marcado com `data-canvas` (o palco do modo músico)
 * segue o claro ou o escuro dele: é ela que aparece ao puxar além do fim e que dá a cor da barra de
 * rolagem. `!important` vence o `color-scheme` que o next-themes põe no `style` do `<html>`.
 */
const canvasRules = (root: string, palettes: Readonly<Record<ThemeName, Palette>>) =>
  (['light', 'dark'] as const).map(
    (scheme) =>
      `${root}:has([data-canvas="${scheme}"]){background-color:${palettes[scheme].background};color-scheme:${scheme}!important;}`,
  );

/**
 * Folha de estilo com todas as paletas. A padrão vale em `:root`, `.light` e `.dark`; as demais,
 * quando o `<html>` tem `data-palette`. Qualquer container pode fixar o claro ou o escuro, e um
 * container com `data-palette` da padrão a fixa sobre a escolhida.
 */
export function themeStylesheet(): string {
  const standard = themes[defaultPaletteName];
  const chosen = paletteNames
    .filter((name) => name !== defaultPaletteName)
    .flatMap((name) => {
      const root = `[data-palette="${name}"]`;
      return [
        rule(`${root},${root} .light`, themes[name].light, 'light'),
        rule(`${root}.dark,${root} .dark`, themes[name].dark, 'dark'),
        ...canvasRules(root, themes[name]),
      ];
    });
  // A padrão também pode ser fixada num container, sobre a escolhida na página: as telas de acesso
  // usam a identidade do produto antes de alguém entrar. Vem por último e alcança o container.
  const fixed = `[data-palette="${defaultPaletteName}"]`;
  return [
    rule(':root,.light', standard.light, 'light'),
    rule('.dark', standard.dark, 'dark'),
    ...canvasRules(':root', standard),
    ...chosen,
    rule(`${fixed},${fixed} .light`, standard.light, 'light'),
    rule(`${fixed}.dark,.dark ${fixed},${fixed} .dark`, standard.dark, 'dark'),
  ].join('\n');
}
