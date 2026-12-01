import { nativeTheme, type NativeTheme, type ThemeName } from '@missa/design-tokens';
import { createContext, use, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

export type ThemePreference = ThemeName | 'system';

interface ThemeValue {
  readonly theme: NativeTheme;
  readonly preference: ThemePreference;
  setPreference(preference: ThemePreference): void;
}

const ThemeContext = createContext<ThemeValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme() === 'dark' ? 'dark' : 'light';
  const [preference, setPreference] = useState<ThemePreference>('system');
  const theme = nativeTheme(preference === 'system' ? system : preference);
  return <ThemeContext value={{ theme, preference, setPreference }}>{children}</ThemeContext>;
}

/** Aplica um tema fixo a uma parte da árvore (modo músico, design). */
export function ThemeScope({ name, children }: { name: ThemeName; children: ReactNode }) {
  const parent = useThemeContext();
  return <ThemeContext value={{ ...parent, theme: nativeTheme(name) }}>{children}</ThemeContext>;
}

export function useThemeContext(): ThemeValue {
  const value = use(ThemeContext);
  if (!value) throw new Error('ThemeProvider ausente');
  return value;
}

export const useTheme = (): NativeTheme => useThemeContext().theme;

/** Nomes das famílias carregadas em `_layout`. */
export const fonts = {
  regular: 'Inter',
  bold: 'Inter Bold',
  mono: 'JetBrains Mono',
  monoBold: 'JetBrains Mono Bold',
} as const;
