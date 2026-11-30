import { fontFamily, fontSize, lineHeight, radius, spacing, touchTarget } from './scales';
import { themes, type Palette, type ThemeName } from './themes';

export interface NativeTheme {
  readonly name: ThemeName;
  readonly colors: Palette;
  readonly spacing: typeof spacing;
  readonly radius: typeof radius;
  readonly fontFamily: typeof fontFamily;
  readonly fontSize: typeof fontSize;
  readonly lineHeight: typeof lineHeight;
  readonly touchTarget: number;
}

/** Tema pronto para React Native. */
export function nativeTheme(name: ThemeName): NativeTheme {
  return {
    name,
    colors: themes[name],
    spacing,
    radius,
    fontFamily,
    fontSize,
    lineHeight,
    touchTarget,
  };
}
