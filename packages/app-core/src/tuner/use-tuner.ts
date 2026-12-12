'use client';

import {
  createTuner,
  DEFAULT_REFERENCE_A4,
  isReferenceA4,
  type PcmBlock,
  type Tuner,
  type TunerMode,
  type TunerReading,
  type TunerSettings,
} from '@missa/chords';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  type AppVisibility,
  type MicrophoneFailure,
  useAppVisibility,
  useMicrophone,
} from '../platform/services';

export interface TunerOptions {
  readonly mode: TunerMode;
  /** Preferência local da pessoa; fora de 430 a 450 Hz, vale 440 Hz. */
  readonly referenceA4: number;
}

export type TunerStatus =
  /** A plataforma não tem microfone ou não sabe quando o app sai da tela. */
  | { readonly kind: 'unavailable' }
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

type Capture =
  | { readonly kind: 'idle' }
  | { readonly kind: 'starting' }
  | { readonly kind: 'listening' }
  | { readonly kind: 'failed'; readonly failure: MicrophoneFailure };

const WAITING: TunerReading = { kind: 'waiting' };
const alwaysVisible = () => true;
const noSubscription = () => () => undefined;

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

function useVisible(visibility: AppVisibility | undefined): boolean {
  return useSyncExternalStore(
    visibility ? visibility.subscribe : noSubscription,
    visibility ? visibility.isVisible : alwaysVisible,
    alwaysVisible,
  );
}

/** O afinador só aparece onde há microfone e onde a captura sabe parar em segundo plano. */
export function useTunerAvailable(): boolean {
  return useMicrophone() !== undefined && useAppVisibility() !== undefined;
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
 * está aberta e à vista; para ao sair dela e em segundo plano, e volta sozinho ao reaparecer.
 * O som só passa pela análise em memória: nada é guardado nem enviado.
 */
export function useTuner(options: TunerOptions): TunerController {
  const microphone = useMicrophone();
  const visibility = useAppVisibility();
  const available = microphone !== undefined && visibility !== undefined;
  const visible = useVisible(visibility);
  const settings = useTunerSettings(options);
  const [capture, setCapture] = useState<Capture>({ kind: 'idle' });
  const [reading, setReading] = useState<TunerReading>(WAITING);
  const session = useRef(0);
  const stopCurrent = useRef<(() => void) | null>(null);
  const refused = useRef(false);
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

  const end = useCallback(() => {
    // Um número por captura: blocos e respostas de uma captura encerrada são ignorados.
    session.current += 1;
    stopCurrent.current?.();
    stopCurrent.current = null;
  }, []);

  const begin = useCallback(() => {
    if (!microphone) return;
    const id = (session.current += 1);
    const isCurrent = () => session.current === id;
    restartReading();
    setCapture({ kind: 'starting' });
    const onBlock = (block: PcmBlock) => {
      if (!isCurrent() || !tuner.current) return;
      const next = tuner.current.push(block);
      setReading((shown) => (sameReading(shown, next) ? shown : next));
    };
    microphone.start(onBlock).then(
      (result) => {
        if (!isCurrent()) {
          if (result.ok) result.stop();
          return;
        }
        refused.current = !result.ok;
        if (!result.ok) {
          setCapture({ kind: 'failed', failure: result.failure });
          return;
        }
        stopCurrent.current = result.stop;
        setCapture({ kind: 'listening' });
      },
      // Uma captura que nem começa é tratada como falta de suporte; o tipo é o que se registra.
      () => {
        if (!isCurrent()) return;
        refused.current = true;
        setCapture({ kind: 'failed', failure: 'unsupported' });
      },
    );
  }, [microphone, restartReading]);

  useEffect(() => {
    // Depois de uma recusa, só o toque da pessoa pede de novo (`retry`).
    if (!available || !visible || refused.current) return;
    begin();
    return end;
  }, [available, visible, begin, end]);

  const failed = capture.kind === 'failed';
  const retry = useCallback(() => {
    // Só depois de uma recusa: com a captura aberta, outra deixaria o microfone ligado duas vezes.
    if (!available || !visible || !failed) return;
    refused.current = false;
    begin();
  }, [available, visible, failed, begin]);

  const blocked = failed && capture.failure === 'blocked';
  const openSettings = blocked && microphone?.openSettings ? microphone.openSettings : null;

  return { status: statusOf({ available, visible, capture, reading }), retry, openSettings };
}

function statusOf({
  available,
  visible,
  capture,
  reading,
}: {
  available: boolean;
  visible: boolean;
  capture: Capture;
  reading: TunerReading;
}): TunerStatus {
  if (!available) return { kind: 'unavailable' };
  if (capture.kind === 'failed') return capture;
  if (!visible) return { kind: 'paused' };
  if (capture.kind === 'listening') return { kind: 'listening', reading };
  return { kind: 'starting' };
}
