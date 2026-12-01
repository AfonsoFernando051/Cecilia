'use client';

import { musicianFontSizes } from '@missa/design-tokens';
import { createContext, use, useState, type ReactNode } from 'react';

/** Preferências locais de leitura (RF17, RF19). Não alteram dados compartilhados. */
export interface ReadingPreferences {
  readonly fontSizeIndex: number;
  readonly showChords: boolean;
  /** Tom pessoal por item do repertório (chave estável do item). */
  readonly personalKeys: Readonly<Record<string, string>>;
}

interface PreferencesValue extends ReadingPreferences {
  readonly fontSize: number;
  changeFontSize(step: -1 | 1): void;
  setShowChords(show: boolean): void;
  setPersonalKey(itemKey: string, key: string | null): void;
}

const DEFAULT_FONT_INDEX = 1;
const PreferencesContext = createContext<PreferencesValue | null>(null);

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<ReadingPreferences>({
    fontSizeIndex: DEFAULT_FONT_INDEX,
    showChords: true,
    personalKeys: {},
  });

  const value: PreferencesValue = {
    ...state,
    fontSize: musicianFontSizes[state.fontSizeIndex] ?? musicianFontSizes[DEFAULT_FONT_INDEX],
    changeFontSize: (step) =>
      setState((s) => ({
        ...s,
        fontSizeIndex: Math.min(musicianFontSizes.length - 1, Math.max(0, s.fontSizeIndex + step)),
      })),
    setShowChords: (showChords) => setState((s) => ({ ...s, showChords })),
    setPersonalKey: (itemKey, key) =>
      setState((s) => {
        const others = Object.fromEntries(
          Object.entries(s.personalKeys).filter(([existing]) => existing !== itemKey),
        );
        return { ...s, personalKeys: key === null ? others : { ...others, [itemKey]: key } };
      }),
  };
  return <PreferencesContext value={value}>{children}</PreferencesContext>;
}

export function usePreferences(): PreferencesValue {
  const value = use(PreferencesContext);
  if (!value) throw new Error('PreferencesProvider ausente');
  return value;
}
