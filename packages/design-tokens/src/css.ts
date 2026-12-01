import { themes, type Palette } from './themes';

const toKebabCase = (token: string) =>
  token.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

/** Converte uma paleta em custom properties `--mm-*` (prefixo evita colisão com Tailwind e shadcn). */
export function cssVariables(palette: Palette): Record<string, string> {
  return Object.fromEntries(
    Object.entries(palette).map(([token, value]) => [`--mm-${toKebabCase(token)}`, value]),
  );
}

const declarations = (palette: Palette) =>
  Object.entries(cssVariables(palette))
    .map(([name, value]) => `${name}:${value};`)
    .join('');

/** Folha de estilo: claro em `:root` e `.light`, escuro em `.dark` (qualquer container). */
export function themeStylesheet(): string {
  return [
    `:root,.light{${declarations(themes.light)}color-scheme:light;}`,
    `.dark{${declarations(themes.dark)}color-scheme:dark;}`,
  ].join('\n');
}
