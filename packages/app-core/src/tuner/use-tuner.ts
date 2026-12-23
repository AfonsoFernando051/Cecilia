'use client';

import {
  createTuner,
  DEFAULT_REFERENCE_A4,
  isReferenceA4,
  type Tuner,
  type TunerMode,
  type TunerReading,
  type TunerSettings,
} from '@missa/chords';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { type MicrophoneFailure, useAppVisibility, useMicrophone } from '../platform/services';
import { type MicrophoneCapture, useMicrophoneCapture } from '../platform/use-microphone-capture';

export interface TunerOptions {
  readonly mode: TunerMode;
  /** Preferência local da pessoa; fora de 430 a 450 Hz, vale 440 Hz. */
  readonly referenceA4: number;
}

export type TunerStatus =
  /** A plataforma não tem microfone ou não sabe quando o app sai da tela. */
  | { readonly kind: 'unavailable' }
  /** O sistema vai pedir a permissão: a tela diz para quê, e `retry` a pede. */
  | { readonly kind: 'explaining' }
  | { readonly kind: 'starting' }
  | { readonly kind: 'listening'; readonly reading: TunerReading }
  /** O app ou a aba foi para segundo plano: o microfone está desligado. */
  | { readonly kind: 'paused' }
  | { readonly kind: 'failed'; readonly failure: MicrophoneFailure };

export interface TunerController {
  readonly status: TunerStatus;
  /** Pede o microfone de novo. Chame no toque da pessoa: o navegador pode exigir. */
  readonly retry: () => void;
  /** Só com o microfone bloqueado e numa plataforma que abre as configurações. */
  readonly openSettings: (() => Promise<void>) | null;
}

const WAITING: TunerReading = { kind: 'waiting' };

function sameReading(first: TunerReading, second: TunerReading): boolean {
  if (first.kind === 'waiting' || second.kind === 'waiting') return first.kind === second.kind;
  return (
    first.note === second.note &&
    first.string === second.string &&
    first.cents === second.cents &&
    first.inTune === second.inTune &&
    first.sounding === second.sounding
  );
}

/** O afinador só aparece onde há microfone e onde a captura sabe parar em segundo plano. */
export function useTunerAvailable(): boolean {
  return useMicrophone() !== undefined && useAppVisibility() !== undefined;
}

type Consent = 'checking' | 'explaining' | 'ready';

/** Se já se pode ligar o microfone, ou se antes a pessoa precisa saber para que ele serve. */
function useConsent() {
  const willAsk = useMicrophone()?.willAsk;
  const [consent, setConsent] = useState<Consent>(willAsk ? 'checking' : 'ready');

  useEffect(() => {
    if (!willAsk) return undefined;
    let current = true;
    const settle = (asks: boolean) => {
      if (current) setConsent(asks ? 'explaining' : 'ready');
    };
    // Sem resposta, explicar é o lado seguro: a pessoa ainda liga o microfone com um toque.
    willAsk().then(settle, () => settle(true));
    return () => {
      current = false;
    };
  }, [willAsk]);

  const accept = useCallback(() => setConsent('ready'), []);
  return { consent, accept };
}

function useTunerSettings({ mode, referenceA4 }: TunerOptions): TunerSettings {
  const tuning = mode.kind === 'instrument' ? mode.tuning : null;
  const lockedString = mode.kind === 'instrument' ? mode.lockedString : null;
  const reference = isReferenceA4(referenceA4) ? referenceA4 : DEFAULT_REFERENCE_A4;
  return useMemo(
    () => ({
      mode: tuning === null ? { kind: 'chromatic' } : { kind: 'instrument', tuning, lockedString },
      referenceA4: reference,
    }),
    [tuning, lockedString, reference],
  );
}

/**
 * Caso de uso do afinador (ADR-033, BR26, BR27). Pede o microfone só quando a tela do afinador
 * está aberta e à vista, e explica o uso antes da janela do sistema; para ao sair dela e em segundo plano, e volta sozinho ao reaparecer.
 * O som só passa pela análise em memória: nada é guardado nem enviado.
 */
export function useTuner(options: TunerOptions): TunerController {
  const settings = useTunerSettings(options);
  const [reading, setReading] = useState<TunerReading>(WAITING);
  const tuner = useRef<Tuner | null>(null);
  const settingsRef = useRef(settings);

  const restartReading = useCallback(() => {
    tuner.current = createTuner(settingsRef.current);
    setReading(WAITING);
  }, []);

  useEffect(() => {
    settingsRef.current = settings;
    restartReading();
  }, [settings, restartReading]);

  const { consent, accept } = useConsent();
  const capture = useMicrophoneCapture({
    enabled: consent === 'ready',
    onStart: restartReading,
    onBlock: (block) => {
      if (!tuner.current) return;
      const next = tuner.current.push(block);
      setReading((shown) => (sameReading(shown, next) ? shown : next));
    },
  });
  const { retry, openSettings } = capture;
  if (capture.available && consent === 'explaining') {
    return { status: { kind: 'explaining' }, retry: accept, openSettings: null };
  }
  return { status: statusOf(capture, reading), retry, openSettings };
}

function statusOf(
  { available, visible, state }: MicrophoneCapture,
  reading: TunerReading,
): TunerStatus {
  if (!available) return { kind: 'unavailable' };
  if (state.kind === 'failed') return state;
  if (!visible) return { kind: 'paused' };
  if (state.kind === 'listening') return { kind: 'listening', reading };
  return { kind: 'starting' };
}
