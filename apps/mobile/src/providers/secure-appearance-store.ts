import { isPaletteName } from '@missa/design-tokens';
import * as SecureStore from 'expo-secure-store';
import type { Appearance, AppearanceStore, ThemePreference } from '../theme/theme';

const KEY = 'missa.appearance';

const isPreference = (value: unknown): value is ThemePreference =>
  value === 'system' || value === 'light' || value === 'dark';

function parse(stored: string): unknown {
  try {
    return JSON.parse(stored);
  } catch {
    return null;
  }
}

/** Só aceita o que o app ainda reconhece. */
function remembered(value: unknown): Partial<Appearance> {
  if (typeof value !== 'object' || value === null) return {};
  return {
    ...('preference' in value && isPreference(value.preference)
      ? { preference: value.preference }
      : {}),
    ...('palette' in value && isPaletteName(value.palette) ? { palette: value.palette } : {}),
  };
}

/**
 * A aparência não é segredo; usa o armazenamento seguro porque o app já o inclui. Fica no
 * aparelho depois de sair da conta.
 */
export function createSecureAppearanceStore(): AppearanceStore {
  return {
    async read() {
      const stored = await SecureStore.getItemAsync(KEY);
      return stored === null ? {} : remembered(parse(stored));
    },
    write: (appearance) => SecureStore.setItemAsync(KEY, JSON.stringify(appearance)),
  };
}
