import { fontFamily, fontSize, lineHeight, radius, spacing, touchTarget } from './scales';
import {
  defaultPaletteName,
  themes,
  type Palette,
  type PaletteName,
  type ThemeName,
} from './themes';

export interface NativeTheme {
  readonly name: ThemeName;
  readonly palette: PaletteName;
  readonly colors: Palette;
  readonly spacing: typeof spacing;
  readonly radius: typeof radius;
  readonly fontFamily: typeof fontFamily;
  readonly fontSize: typeof fontSize;
  readonly lineHeight: typeof lineHeight;
  readonly touchTarget: number;
}

/** Tema pronto para React Native. */
export function nativeTheme(
  name: ThemeName,
  palette: PaletteName = defaultPaletteName,
): NativeTheme {
  return {
    name,
    palette,
    colors: themes[palette][name],
    spacing,
    radius,
    fontFamily,
    fontSize,
    lineHeight,
    touchTarget,
  };
}
