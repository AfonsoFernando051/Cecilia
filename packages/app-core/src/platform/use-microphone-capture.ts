'use client';

import type { PcmBlock } from '@missa/chords';
import { useCallback, useEffect, useRef, useState } from 'react';
import { type MicrophoneFailure, useAppVisibility, useMicrophone } from './services';
import { useVisible } from './use-visible';

export type CaptureState =
  | { readonly kind: 'idle' }
  | { readonly kind: 'starting' }
  | { readonly kind: 'listening' }
  | { readonly kind: 'failed'; readonly failure: MicrophoneFailure };

export interface CaptureOptions {
  /** A pessoa está numa função que usa o microfone. */
  readonly enabled: boolean;
  /** Antes de cada captura: a análise recomeça do zero. */
  readonly onStart: () => void;
  readonly onBlock: (block: PcmBlock) => void;
}

export interface MicrophoneCapture {
  /** Há microfone e a plataforma sabe dizer quando o app sai da vista. */
  readonly available: boolean;
  readonly visible: boolean;
  readonly state: CaptureState;
  /** Pede o microfone de novo. Chame no toque da pessoa: o navegador pode exigir. */
  readonly retry: () => void;
  /** Só com o microfone bloqueado e numa plataforma que abre as configurações. */
  readonly openSettings: (() => Promise<void>) | null;
}

/**
 * A captura do microfone, comum ao afinador e ao Treino vocal (BR26): só com a função aberta e à
 * vista; para ao sair dela e em segundo plano, e volta sozinha ao reaparecer. Os blocos só passam
 * por aqui: nada é guardado nem enviado.
 */
export function useMicrophoneCapture(options: CaptureOptions): MicrophoneCapture {
  const microphone = useMicrophone();
  const visibility = useAppVisibility();
  const available = microphone !== undefined && visibility !== undefined;
  const visible = useVisible();
  const { enabled } = options;

  const [state, setState] = useState<CaptureState>({ kind: 'idle' });
  const session = useRef(0);
  const stopCurrent = useRef<(() => void) | null>(null);
  const refused = useRef(false);
  const handlers = useRef(options);

  useEffect(() => {
    handlers.current = options;
  });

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
    const refuse = (failure: MicrophoneFailure) => {
      refused.current = true;
      setState({ kind: 'failed', failure });
    };
    handlers.current.onStart();
    setState({ kind: 'starting' });
    microphone
      .start((block) => {
        if (isCurrent()) handlers.current.onBlock(block);
      })
      .then(
        (result) => {
          if (!isCurrent()) {
            if (result.ok) result.stop();
            return;
          }
          if (!result.ok) {
            refuse(result.failure);
            return;
          }
          refused.current = false;
          stopCurrent.current = result.stop;
          setState({ kind: 'listening' });
        },
        // Uma captura que nem começa é tratada como falta de suporte; o tipo é o que se registra.
        () => {
          if (isCurrent()) refuse('unsupported');
        },
      );
  }, [microphone]);

  useEffect(() => {
    // Depois de uma recusa, só o toque da pessoa pede de novo (`retry`).
    if (!enabled || !available || !visible || refused.current) return undefined;
    begin();
    return end;
  }, [enabled, available, visible, begin, end]);

  useEffect(() => {
    // Desligar esquece a recusa: ligar de novo já é um toque da pessoa.
    if (enabled) return;
    refused.current = false;
    setState({ kind: 'idle' });
  }, [enabled]);

  const failed = state.kind === 'failed';
  const retry = useCallback(() => {
    // Só depois de uma recusa: com a captura aberta, outra deixaria o microfone ligado duas vezes.
    if (!available || !visible || !failed) return;
    refused.current = false;
    begin();
  }, [available, visible, failed, begin]);

  const blocked = failed && state.failure === 'blocked';
  return {
    available,
    visible,
    state,
    retry,
    openSettings: blocked && microphone?.openSettings ? microphone.openSettings : null,
  };
}
