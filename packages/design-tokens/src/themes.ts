/** Cores de marca do handoff de design: fixas nos dois temas. */
export const brand = {
  primary: '#243B32',
  gold: '#C9A66B',
} as const;

export type ThemeName = 'light' | 'dark';

/** Tokens semânticos de cor. Componentes usam estes nomes, nunca valores soltos. */
export interface Palette {
  readonly background: string;
  readonly foreground: string;
  readonly card: string;
  readonly primary: string;
  readonly primaryForeground: string;
  /** Seleção e item ativo. */
  readonly secondary: string;
  readonly secondaryForeground: string;
  readonly muted: string;
  readonly mutedForeground: string;
  /** Hover de menus; neutro de propósito, não dourado. */
  readonly accent: string;
  readonly accentForeground: string;
  readonly destructive: string;
  readonly destructiveForeground: string;
  /** Divisores decorativos. */
  readonly border: string;
  /** Borda de campos, com contraste de componente. */
  readonly input: string;
  readonly ring: string;
  /** Detalhe de marca. No tema claro nunca é cor de texto. */
  readonly gold: string;
  readonly chord: string;
  /** Rótulo de momento litúrgico. */
  readonly rubric: string;
  /** Tom alterado no evento. */
  readonly keyChanged: string;
  readonly keyChangedForeground: string;
  readonly success: string;
  readonly warning: string;
  readonly liturgicalViolet: string;
  readonly liturgicalRose: string;
  readonly liturgicalWhite: string;
  readonly liturgicalGreen: string;
  readonly liturgicalRed: string;
}

export type ColorToken = keyof Palette;

const light: Palette = {
  background: '#F7F7F2',
  foreground: '#19221E',
  card: '#FFFFFF',
  primary: brand.primary,
  primaryForeground: '#FFFFFF',
  secondary: '#E4ECE6',
  secondaryForeground: '#243B32',
  muted: '#EEEFE7',
  mutedForeground: '#5B6660',
  accent: '#EEEFE7',
  accentForeground: '#19221E',
  destructive: '#B42318',
  destructiveForeground: '#FFFFFF',
  border: '#E2E3D9',
  input: '#838D86',
  ring: '#527461',
  gold: brand.gold,
  chord: '#85662B',
  rubric: '#527461',
  keyChanged: '#F4EDE0',
  keyChangedForeground: '#6F5421',
  success: '#2F6B44',
  warning: '#6F5421',
  liturgicalViolet: '#6B4FA0',
  liturgicalRose: '#C2577F',
  liturgicalWhite: '#FFFFFF',
  liturgicalGreen: '#3E7A52',
  liturgicalRed: '#B42318',
};

const dark: Palette = {
  background: '#19221E',
  foreground: '#EEF0EA',
  card: '#212C27',
  primary: '#A8C8B4',
  primaryForeground: '#13201A',
  secondary: '#2C3D34',
  secondaryForeground: '#EEF0EA',
  muted: '#2A3630',
  mutedForeground: '#A3ADA6',
  accent: '#2A3630',
  accentForeground: '#EEF0EA',
  destructive: '#F2836F',
  destructiveForeground: '#13201A',
  border: '#34413A',
  input: '#6E7D74',
  ring: '#A8C8B4',
  gold: brand.gold,
  chord: '#C9A66B',
  rubric: '#8FB09C',
  keyChanged: '#3A3324',
  keyChangedForeground: '#D9BC85',
  success: '#7FBF95',
  warning: '#D9BC85',
  liturgicalViolet: '#B59BE0',
  liturgicalRose: '#E58FB0',
  liturgicalWhite: '#EEF0EA',
  liturgicalGreen: '#7FBF95',
  liturgicalRed: '#F2836F',
};

export const themes: Readonly<Record<ThemeName, Palette>> = { light, dark };
