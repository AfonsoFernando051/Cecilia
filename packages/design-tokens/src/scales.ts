/** Escala de espaçamento em px (base 4). */
export const spacing = {
  0: 0,
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  10: 40,
  12: 48,
  16: 64,
} as const;

/** `lg`: botões e campos; `xl`: chips e folhas; `xxl`: cartões e painéis. */
export const radius = {
  sm: 6,
  md: 8,
  lg: 10,
  xl: 14,
  xxl: 16,
  full: 9999,
} as const;

export const fontFamily = {
  sans: 'Inter',
  /** Letra e acordes das cifras. */
  mono: 'JetBrains Mono',
} as const;

export const fontSize = {
  xs: 12,
  sm: 14,
  md: 16,
  lg: 18,
  xl: 20,
  '2xl': 24,
  '3xl': 30,
  '4xl': 36,
} as const;

/** Níveis do modo músico: 14 a 32 px (handoff de design). */
export const musicianFontSizes = [14, 16, 18, 20, 22, 24, 28, 32] as const;

export const lineHeight = {
  tight: 1.2,
  normal: 1.5,
  relaxed: 1.7,
} as const;

/** Alvo de toque mínimo (pt/px). */
export const touchTarget = 44;

export const motion = {
  fast: 120,
  normal: 200,
} as const;
