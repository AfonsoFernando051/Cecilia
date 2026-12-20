export type ThemeName = 'light' | 'dark';

/** Tokens semânticos de cor. Componentes usam estes nomes, nunca valores soltos. */
export interface Palette {
  readonly background: string;
  readonly foreground: string;
  readonly card: string;
  readonly primary: string;
  readonly primaryForeground: string;
  /** Hover do botão principal: opaco, para não perder contraste sobre o fundo. */
  readonly primaryHover: string;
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
  readonly destructiveHover: string;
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
  /** Marca do produto: igual no claro e no escuro de cada paleta. */
  readonly logoBackground: string;
  readonly logoMark: string;
}

/** Paletas que a pessoa pode escolher, na ordem em que aparecem. */
export const paletteNames = ['cecilia', 'orange', 'green', 'teal', 'classic'] as const;
export type PaletteName = (typeof paletteNames)[number];

export const defaultPaletteName: PaletteName = 'cecilia';

export const isPaletteName = (value: unknown): value is PaletteName =>
  paletteNames.some((name) => name === value);

export type ColorToken = keyof Palette;

/** Quanto o hover se afasta da cor de repouso. */
const HOVER_SHIFT = 0.15;

function mix(color: string, toward: string, amount: number): string {
  const channel = (hex: string, index: number) =>
    parseInt(hex.slice(1 + index * 2, 3 + index * 2), 16);
  const mixed = [0, 1, 2].map((index) =>
    Math.round(channel(color, index) * (1 - amount) + channel(toward, index) * amount)
      .toString(16)
      .padStart(2, '0'),
  );
  return `#${mixed.join('')}`.toUpperCase();
}

/**
 * O hover escurece no claro e clareia no escuro, sempre para longe da cor do texto do botão:
 * assim ele nunca fica menos legível que em repouso.
 */
function withHover(
  palette: Omit<Palette, 'primaryHover' | 'destructiveHover'>,
  scheme: ThemeName,
): Palette {
  const toward = scheme === 'light' ? '#000000' : '#FFFFFF';
  return {
    ...palette,
    primaryHover: mix(palette.primary, toward, HOVER_SHIFT),
    destructiveHover: mix(palette.destructive, toward, HOVER_SHIFT),
  };
}

/** Neutros comuns às paletas de destaque do design "opções de paleta". */
const neutralLight = {
  background: '#FFFFFF',
  foreground: '#1A1A1A',
  card: '#FFFFFF',
  primaryForeground: '#FFFFFF',
  muted: '#F4F4F5',
  mutedForeground: '#5E5E66',
  accent: '#F4F4F5',
  accentForeground: '#1A1A1A',
  destructive: '#B42318',
  destructiveForeground: '#FFFFFF',
  border: '#E4E4E7',
  input: '#8B8B93',
  success: '#1F7A3E',
  warning: '#8A5300',
  liturgicalViolet: '#6B4FA0',
  liturgicalRose: '#C2577F',
  liturgicalWhite: '#FFFFFF',
  liturgicalGreen: '#3E7A52',
  liturgicalRed: '#B42318',
} as const;

const neutralDark = {
  background: '#161718',
  foreground: '#EDEDED',
  card: '#1F2022',
  primaryForeground: '#121314',
  muted: '#29292C',
  mutedForeground: '#A6A6AB',
  accent: '#29292C',
  accentForeground: '#EDEDED',
  destructive: '#F2836F',
  destructiveForeground: '#161718',
  border: '#2F3033',
  input: '#6E6F75',
  success: '#6CC48C',
  warning: '#E0B160',
  liturgicalViolet: '#B59BE0',
  liturgicalRose: '#E58FB0',
  liturgicalWhite: '#EDEDED',
  liturgicalGreen: '#7FBF95',
  liturgicalRed: '#F2836F',
} as const;

interface LightAccent {
  readonly primary: string;
  readonly tint: string;
  readonly onTint: string;
  /** Detalhe decorativo, mais claro que o primário. */
  readonly detail: string;
}

interface DarkAccent {
  readonly primary: string;
  readonly tint: string;
  readonly onTint: string;
  readonly chord: string;
  readonly keyChangedForeground: string;
}

function accentThemes(light: LightAccent, dark: DarkAccent): Record<ThemeName, Palette> {
  const logo = { logoBackground: light.primary, logoMark: '#FFFFFF' };
  return {
    light: withHover(
      {
        ...neutralLight,
        ...logo,
        primary: light.primary,
        secondary: light.tint,
        secondaryForeground: light.onTint,
        ring: light.primary,
        gold: light.detail,
        chord: light.primary,
        rubric: light.primary,
        keyChanged: light.tint,
        keyChangedForeground: light.onTint,
      },
      'light',
    ),
    dark: withHover(
      {
        ...neutralDark,
        ...logo,
        primary: dark.primary,
        secondary: dark.tint,
        secondaryForeground: dark.onTint,
        ring: dark.primary,
        gold: dark.primary,
        chord: dark.chord,
        rubric: dark.primary,
        keyChanged: dark.tint,
        keyChangedForeground: dark.keyChangedForeground,
      },
      'dark',
    ),
  };
}

/**
 * Identidade Cecília: o marinho e o dourado do ícone (Santa Cecília ao órgão). No claro, fundo
 * marfim e destaque marinho, com o dourado só como detalhe; no escuro, fundo marinho e destaque
 * dourado. A marca é igual nos dois modos.
 */
const ceciliaLight = {
  background: '#F8F5EE',
  foreground: '#13213E',
  card: '#FFFFFF',
  primary: '#1F3A68',
  primaryForeground: '#FFFFFF',
  secondary: '#E8ECF4',
  secondaryForeground: '#1F3A68',
  muted: '#EFEBE1',
  mutedForeground: '#56607A',
  accent: '#EFEBE1',
  accentForeground: '#13213E',
  destructive: '#B42318',
  destructiveForeground: '#FFFFFF',
  border: '#E3DDCF',
  input: '#7F879A',
  ring: '#1F3A68',
  gold: '#D9A532',
  chord: '#7A5200',
  rubric: '#A33A22',
  keyChanged: '#F6ECD2',
  keyChangedForeground: '#6B4800',
  success: '#1F7A3E',
  warning: '#8A5300',
  liturgicalViolet: '#6B4FA0',
  liturgicalRose: '#C2577F',
  liturgicalWhite: '#FFFFFF',
  liturgicalGreen: '#3E7A52',
  liturgicalRed: '#B42318',
  logoBackground: '#13213E',
  logoMark: '#E9B748',
};

const ceciliaDark = {
  background: '#101B33',
  foreground: '#F4EFE3',
  card: '#172647',
  primary: '#E9B748',
  primaryForeground: '#101B33',
  secondary: '#33301F',
  secondaryForeground: '#F6E2AE',
  muted: '#1E2F53',
  mutedForeground: '#AEB8CC',
  accent: '#1E2F53',
  accentForeground: '#F4EFE3',
  destructive: '#F2836F',
  destructiveForeground: '#101B33',
  border: '#26395F',
  input: '#7381A0',
  ring: '#E9B748',
  gold: '#E9B748',
  chord: '#F0C35E',
  rubric: '#F0907A',
  keyChanged: '#3A3320',
  keyChangedForeground: '#F3D48A',
  success: '#7FD1A3',
  warning: '#E0B160',
  liturgicalViolet: '#B59BE0',
  liturgicalRose: '#E58FB0',
  liturgicalWhite: '#F4EFE3',
  liturgicalGreen: '#7FBF95',
  liturgicalRed: '#F2836F',
  logoBackground: '#13213E',
  logoMark: '#E9B748',
};

const classicLight = {
  background: '#F7F7F2',
  foreground: '#19221E',
  card: '#FFFFFF',
  primary: '#243B32',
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
  gold: '#C9A66B',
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
  logoBackground: '#243B32',
  logoMark: '#C9A66B',
};

const classicDark = {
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
  gold: '#C9A66B',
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
  logoBackground: '#243B32',
  logoMark: '#C9A66B',
};

export const themes: Readonly<Record<PaletteName, Readonly<Record<ThemeName, Palette>>>> = {
  cecilia: { light: withHover(ceciliaLight, 'light'), dark: withHover(ceciliaDark, 'dark') },
  orange: accentThemes(
    { primary: '#C2410C', tint: '#FDEEE5', onTint: '#9A3412', detail: '#EA580C' },
    {
      primary: '#FF8A4C',
      tint: '#3A2418',
      onTint: '#FFE1D0',
      chord: '#FF9B5E',
      keyChangedForeground: '#FFB98F',
    },
  ),
  green: accentThemes(
    { primary: '#157347', tint: '#E6F4EC', onTint: '#0F5A37', detail: '#22A06B' },
    {
      primary: '#4ACB8B',
      tint: '#1B3227',
      onTint: '#D6F2E3',
      chord: '#5BD69A',
      keyChangedForeground: '#9BE5BE',
    },
  ),
  teal: accentThemes(
    { primary: '#0B6E8A', tint: '#E3F2F7', onTint: '#08546A', detail: '#1691B3' },
    {
      primary: '#4FC3E0',
      tint: '#16303A',
      onTint: '#D2EEF6',
      chord: '#62CDE6',
      keyChangedForeground: '#8FDCEE',
    },
  ),
  classic: { light: withHover(classicLight, 'light'), dark: withHover(classicDark, 'dark') },
};
