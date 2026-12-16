import {
  defaultPaletteName,
  nativeTheme,
  type NativeTheme,
  type PaletteName,
  type ThemeName,
} from '@missa/design-tokens';
import { createContext, use, useEffect, useRef, useState, type ReactNode } from 'react';
import { StatusBar, useColorScheme } from 'react-native';

export type ThemePreference = ThemeName | 'system';

/** Aparência escolhida neste aparelho. */
export interface Appearance {
  readonly preference: ThemePreference;
  readonly palette: PaletteName;
}

export interface AppearanceStore {
  read(): Promise<Partial<Appearance>>;
  write(appearance: Appearance): Promise<void>;
}

interface ThemeValue {
  readonly theme: NativeTheme;
  readonly preference: ThemePreference;
  setPreference(preference: ThemePreference): void;
  setPalette(palette: PaletteName): void;
}

const ThemeContext = createContext<ThemeValue | null>(null);
const DEFAULT_APPEARANCE: Appearance = { preference: 'system', palette: defaultPaletteName };

/**
 * Lembrar a aparência é conveniência: se o armazenamento do aparelho falhar, o app segue com a
 * escolha em memória em vez de interromper o uso.
 */
const keepInMemory = () => undefined;

/** Sem armazenamento (componentes isolados), a escolha vale só enquanto a árvore existir. */
const NOTHING_REMEMBERED: AppearanceStore = {
  read: async () => ({}),
  write: async () => undefined,
};

function useAppearance(store: AppearanceStore) {
  const [appearance, setAppearance] = useState(DEFAULT_APPEARANCE);
  const chosen = useRef(false);

  useEffect(() => {
    store.read().then((remembered) => {
      if (!chosen.current) setAppearance((current) => ({ ...current, ...remembered }));
    }, keepInMemory);
  }, [store]);

  const choose = (change: Partial<Appearance>) => {
    chosen.current = true;
    const next = { ...appearance, ...change };
    setAppearance(next);
    store.write(next).catch(keepInMemory);
  };

  return { appearance, choose };
}

export function ThemeProvider({
  store = NOTHING_REMEMBERED,
  children,
}: {
  store?: AppearanceStore;
  children: ReactNode;
}) {
  const system = useColorScheme() === 'dark' ? 'dark' : 'light';
  const { appearance, choose } = useAppearance(store);
  const { preference, palette } = appearance;
  const value: ThemeValue = {
    theme: nativeTheme(preference === 'system' ? system : preference, palette),
    preference,
    setPreference: (next) => choose({ preference: next }),
    setPalette: (next) => choose({ palette: next }),
  };
  return (
    <ThemeContext value={value}>
      {/* A pessoa pode escolher um modo diferente do telefone: os ícones do topo acompanham. */}
      <StatusBar barStyle={value.theme.name === 'dark' ? 'light-content' : 'dark-content'} />
      {children}
    </ThemeContext>
  );
}

interface ThemeScopeProps {
  readonly name: ThemeName;
  /** Outra paleta, para mostrar as cores dela (a escolha das cores no Perfil). */
  readonly palette?: PaletteName;
  readonly children: ReactNode;
}

/**
 * Aplica o claro ou o escuro a uma parte da árvore (modo músico), na mesma paleta ou em outra.
 */
export function ThemeScope({ name, palette, children }: ThemeScopeProps) {
  const parent = useThemeContext();
  const theme = nativeTheme(name, palette ?? parent.theme.palette);
  return <ThemeContext value={{ ...parent, theme }}>{children}</ThemeContext>;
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
