'use client';

import { keyChord } from '@missa/chords';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useVisible } from '../platform/use-visible';
import type { NotePlayer } from '../vocal/use-warmup-session';

/** O bastante para ouvir o acorde e achar a primeira nota. */
const CHORD_SECONDS = 2;

export interface GiveKeyController {
  readonly sounding: boolean;
  /** Toca o acorde do tom; tocando, cala. */
  readonly toggle: () => void;
}

/**
 * Caso de uso de "Dar o tom" (DEM-106): o acorde do tom que soa, para o grupo entrar à capela. O
 * som é feito no aparelho e para ao trocar de tom ou de música, ao sair e em segundo plano.
 */
export function useGiveKey(soundKey: string, player: NotePlayer): GiveKeyController {
  const [sounding, setSounding] = useState(false);
  const visible = useVisible();
  const stopCurrent = useRef<(() => void) | null>(null);

  const silence = useCallback(() => {
    stopCurrent.current?.();
    stopCurrent.current = null;
    setSounding(false);
  }, []);

  useEffect(() => silence, [soundKey, visible, silence]);

  const toggle = () => {
    if (sounding) {
      silence();
      return;
    }
    const stop = player.play([{ notes: keyChord(soundKey), seconds: CHORD_SECONDS }]);
    const timer = setTimeout(() => {
      stopCurrent.current = null;
      setSounding(false);
    }, CHORD_SECONDS * 1000);
    stopCurrent.current = () => {
      clearTimeout(timer);
      stop();
    };
    setSounding(true);
  };

  return { sounding, toggle };
}
