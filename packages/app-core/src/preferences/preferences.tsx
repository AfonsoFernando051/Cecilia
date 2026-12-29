'use client';

import { musicianFontSizes, type ThemeName } from '@missa/design-tokens';
import type { MelodyRange } from '@missa/domain';
import { createContext, use, useEffect, useRef, useState, type ReactNode } from 'react';
import { DEFAULT_AUTO_SCROLL_SPEED, stepAutoScrollSpeed } from '../musician/auto-scroll';
import { useReadingInstrumentStore } from '../platform/services';
import type { ReadingInstrument } from './reading-instrument';

/** Preferências locais de leitura (RF17, RF19). Não alteram dados compartilhados. */
export interface ReadingPreferences {
  readonly fontSizeIndex: number;
  readonly showChords: boolean;
  /** Desenhos dos acordes acima da cifra no modo músico. */
  readonly showChordDiagrams: boolean;
  /** Riffs, dedilhados e tablaturas da cifra no modo músico (BR37). */
  readonly showRiffs: boolean;
  /** Nível de velocidade da rolagem automática do modo músico (BR38). */
  readonly autoScrollSpeed: number;
  /** Tema próprio do modo músico, escuro por padrão (design). */
  readonly stageTheme: ThemeName;
  /** Tom pessoal por item do repertório (chave estável do item). */
  readonly personalKeys: Readonly<Record<string, string>>;
}

interface PreferencesValue extends ReadingPreferences {
  /** Instrumento de quem lê no modo músico, lembrado neste aparelho (BR68). */
  readonly instrument: ReadingInstrument;
  setInstrument(instrument: ReadingInstrument): void;
  readonly capos: Readonly<Record<string, number>>;
  setCapo: (songId: string, fret: number) => void;
  /** Notas da melodia que a pessoa informou só para si, no tom original de cada versão (BR54). */
  readonly melodies: Readonly<Record<string, MelodyRange>>;
  setMelody: (songVersionId: string, melody: MelodyRange) => void;
  readonly fontSize: number;
  changeFontSize(step: -1 | 1): void;
  setShowChords(show: boolean): void;
  setShowChordDiagrams(show: boolean): void;
  setShowRiffs(show: boolean): void;
  changeAutoScrollSpeed(step: -1 | 1): void;
  setStageTheme(theme: ThemeName): void;
  setPersonalKey(itemKey: string, key: string | null): void;
}

/** 18 px na escala do modo músico. */
const DEFAULT_FONT_INDEX = 2;

/** Lembrar o instrumento é conveniência: sem ler nem guardar, a escolha vale nesta visita. */
const keepInMemory = () => undefined;

function useReadingInstrument() {
  const store = useReadingInstrumentStore();
  const [instrument, setCurrent] = useState<ReadingInstrument>('guitar');
  const chosen = useRef(false);

  useEffect(() => {
    store?.read().then((saved) => {
      // A escolha feita antes de o aparelho responder é mais nova que a guardada.
      if (!chosen.current && saved !== null) setCurrent(saved);
    }, keepInMemory);
  }, [store]);

  const setInstrument = (next: ReadingInstrument) => {
    chosen.current = true;
    setCurrent(next);
    store?.write(next).catch(keepInMemory);
  };
  return { instrument, setInstrument };
}

const PreferencesContext = createContext<PreferencesValue | null>(null);

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const readingInstrument = useReadingInstrument();
  const [capos, setCapos] = useState<Record<string, number>>({});
  const [melodies, setMelodies] = useState<Record<string, MelodyRange>>({});
  const [state, setState] = useState<ReadingPreferences>({
    fontSizeIndex: DEFAULT_FONT_INDEX,
    showChords: true,
    showChordDiagrams: true,
    showRiffs: true,
    autoScrollSpeed: DEFAULT_AUTO_SCROLL_SPEED,
    stageTheme: 'dark',
    personalKeys: {},
  });

  const value: PreferencesValue = {
    ...state,
    ...readingInstrument,
    capos,
    melodies,
    setMelody: (id, melody) => setMelodies((current) => ({ ...current, [id]: melody })),
    setCapo: (id, fret) => setCapos((current) => ({ ...current, [id]: fret })),
    fontSize: musicianFontSizes[state.fontSizeIndex] ?? musicianFontSizes[DEFAULT_FONT_INDEX],
    changeFontSize: (step) =>
      setState((s) => ({
        ...s,
        fontSizeIndex: Math.min(musicianFontSizes.length - 1, Math.max(0, s.fontSizeIndex + step)),
      })),
    setShowChords: (showChords) => setState((s) => ({ ...s, showChords })),
    setShowChordDiagrams: (showChordDiagrams) => setState((s) => ({ ...s, showChordDiagrams })),
    setShowRiffs: (showRiffs) => setState((s) => ({ ...s, showRiffs })),
    changeAutoScrollSpeed: (step) =>
      setState((s) => ({ ...s, autoScrollSpeed: stepAutoScrollSpeed(s.autoScrollSpeed, step) })),
    setStageTheme: (stageTheme) => setState((s) => ({ ...s, stageTheme })),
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

/** A Biblioteca e seu modo músico compartilham o ajuste de leitura da sessão. */
export function useSongArrangement(songId: string, originalKey: string) {
  const preferences = usePreferences();
  const id = `song:${songId}`;
  return {
    readingKey: preferences.personalKeys[id] ?? originalKey,
    setReadingKey: (key: string) =>
      preferences.setPersonalKey(id, key === originalKey ? null : key),
    capo: preferences.capos[id] ?? 0,
    setCapo: (fret: number) => preferences.setCapo(id, fret),
  };
}
