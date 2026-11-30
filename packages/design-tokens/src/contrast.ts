const HEX_COLOR = /^#([0-9a-f]{6})$/i;
const LINEAR_THRESHOLD = 0.03928;
const LUMINANCE_OFFSET = 0.05;

function channelLuminance(channel: number): number {
  const value = channel / 255;
  return value <= LINEAR_THRESHOLD ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function relativeLuminance(hex: string): number {
  const match = HEX_COLOR.exec(hex);
  if (!match?.[1]) throw new RangeError(`expected #RRGGBB color, got ${hex}`);
  const value = Number.parseInt(match[1], 16);
  const [red, green, blue] = [(value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff].map(
    channelLuminance,
  ) as [number, number, number];
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/** Razão de contraste WCAG 2.x entre duas cores #RRGGBB (1 a 21). */
export function contrastRatio(foreground: string, background: string): number {
  const [lighter, darker] = [relativeLuminance(foreground), relativeLuminance(background)].sort(
    (a, b) => b - a,
  ) as [number, number];
  return (lighter + LUMINANCE_OFFSET) / (darker + LUMINANCE_OFFSET);
}
