'use client';

import {
  createExtremeFinder,
  createVoiceReader,
  type Extreme,
  type ExtremeReading,
  type PcmBlock,
} from '@missa/chords';
import type { VocalSpan } from '@missa/domain';
import { useRef, useState } from 'react';
import { useMicrophone, type MicrophoneFailure } from '../platform/services';
import { useMicrophoneCapture } from '../platform/use-microphone-capture';

export interface SpanMeter {
  /** Há microfone e o Treino vocal o usa nesta plataforma (BR26). */
  readonly available: boolean;
  /** O extremo que a pessoa procura agora; nulo quando não está medindo. */
  readonly side: Extreme | null;
  readonly status: 'starting' | 'listening' | 'failed';
  readonly failure: MicrophoneFailure | null;
  readonly openSettings: (() => Promise<void>) | null;
  /** A nota que ela segura agora e a extrema até aqui, em MIDI. */
  readonly current: number | null;
  readonly extreme: number | null;
  /** Começa, ou pede o microfone de novo. Chame no toque da pessoa. */
  readonly start: () => void;
  /** Fica com a nota extrema e passa à próxima parte; sem nota segurada, não faz nada. */
  readonly confirm: () => void;
  /** Esquece a nota extrema desta parte: um ruído ou uma fala pode ter entrado como nota. */
  readonly redo: () => void;
  readonly cancel: () => void;
}

const NOTHING: ExtremeReading = { current: null, extreme: null };

/**
 * Caso de uso de medir a extensão (BR50): a pessoa desce até a nota mais grave confortável,
 * confirma, sobe até a mais aguda e confirma. O som é analisado em memória e descartado (BR26).
 */
export function useSpanMeter(onMeasured: (span: VocalSpan) => void): SpanMeter {
  const microphone = useMicrophone();
  const [side, setSide] = useState<Extreme | null>(null);
  const [lowest, setLowest] = useState<number | null>(null);
  const [heard, setHeard] = useState(NOTHING);
  const reader = useRef(createVoiceReader());
  const finder = useRef(createExtremeFinder('lowest'));

  const search = (next: Extreme | null) => {
    if (next) finder.current = createExtremeFinder(next);
    setHeard(NOTHING);
    setSide(next);
  };

  const capture = useMicrophoneCapture({
    enabled: side !== null,
    onStart: () => {
      reader.current = createVoiceReader();
    },
    onBlock: (block: PcmBlock) => {
      const next = finder.current.push(reader.current.push(block));
      setHeard((shown) =>
        shown.current === next.current && shown.extreme === next.extreme ? shown : next,
      );
    },
  });
  const { state } = capture;

  return {
    available: capture.available && microphone?.silencesPlayback !== true,
    side,
    status: state.kind === 'idle' ? 'starting' : state.kind,
    failure: state.kind === 'failed' ? state.failure : null,
    openSettings: capture.openSettings,
    current: heard.current,
    extreme: heard.extreme,
    start: () => {
      if (side) capture.retry();
      else search('lowest');
    },
    confirm: () => {
      if (heard.extreme === null) return;
      if (side === 'lowest') {
        setLowest(heard.extreme);
        search('highest');
      } else if (lowest !== null) {
        search(null);
        onMeasured({ lowest, highest: heard.extreme });
      }
    },
    redo: () => {
      if (side) search(side);
    },
    cancel: () => search(null),
  };
}
