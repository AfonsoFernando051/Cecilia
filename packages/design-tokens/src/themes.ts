/** Cores de marca aprovadas (docs/design/DESIGN_SYSTEM.md). */
export const brand = {
  navy: '#14243D',
  navyDark: '#0B1628',
  gold: '#C9A45C',
} as const;

export type ThemeName = 'light' | 'dark';

/** Tokens semânticos de cor. Componentes usam estes nomes, nunca valores soltos. */
export interface Palette {
  readonly background: string;
  readonly surface: string;
  readonly surfaceMuted: string;
  readonly border: string;
  readonly borderStrong: string;
  readonly text: string;
  readonly textMuted: string;
  readonly primary: string;
  readonly primaryForeground: string;
  /** Dourado decorativo: filetes, marcas e fundos. Não usar como cor de texto no tema claro. */
  readonly accent: string;
  /** Dourado legível como texto sobre os fundos do tema. */
  readonly accentText: string;
  readonly chord: string;
  readonly focus: string;
  readonly danger: string;
  readonly dangerSolid: string;
  readonly dangerForeground: string;
  readonly success: string;
  readonly warning: string;
}

export type ColorToken = keyof Palette;

const light: Palette = {
  background: '#F7F8FA',
  surface: '#FFFFFF',
  surfaceMuted: '#EEF1F5',
  border: '#DDE2EA',
  borderStrong: '#7C8799',
  text: '#172438',
  textMuted: '#596579',
  primary: brand.navy,
  primaryForeground: '#FFFFFF',
  accent: brand.gold,
  accentText: '#7D5F24',
  chord: '#7D5F24',
  focus: '#7D5F24',
  danger: '#B42318',
  dangerSolid: '#B42318',
  dangerForeground: '#FFFFFF',
  success: '#17714A',
  warning: '#8A5300',
};

const dark: Palette = {
  background: brand.navyDark,
  surface: '#17263D',
  surfaceMuted: '#1E3050',
  border: '#2A3B57',
  borderStrong: '#6F809B',
  text: '#EEF1F6',
  textMuted: '#A9B4C5',
  primary: brand.gold,
  primaryForeground: brand.navyDark,
  accent: brand.gold,
  accentText: '#D3B36F',
  chord: '#E2C68A',
  focus: brand.gold,
  danger: '#FF9C8F',
  dangerSolid: '#C4320A',
  dangerForeground: '#FFFFFF',
  success: '#6FD39F',
  warning: '#F2C063',
};

export const themes: Readonly<Record<ThemeName, Palette>> = { light, dark };

export type LiturgicalColor = 'green' | 'purple' | 'white' | 'red' | 'rose';

/**
 * Marcas de cor litúrgica: indicador gráfico sempre acompanhado do nome da cor,
 * por isso não dependem de contraste de texto.
 */
export const liturgicalColors: Readonly<Record<LiturgicalColor, string>> = {
  green: '#2E7D4F',
  purple: '#6B3FA0',
  white: '#F4F1E8',
  red: '#B3261E',
  rose: '#D98BA6',
};
