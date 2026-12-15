import { useCallback, useEffect, useRef, useState } from 'react';
import { useFrames } from '../platform/services';
import { autoScrollDistance } from './auto-scroll';

/** O que a rolagem automática move: a página na web, a área da cifra no app. */
export interface AutoScrollTarget {
  /** Rola para baixo tantos pixels inteiros. */
  scrollBy(pixels: number): void;
  /** A leitura chegou ao fim: não há mais o que rolar. */
  atEnd(): boolean;
}

interface AutoScrollOptions {
  readonly target: AutoScrollTarget;
  /** Nível de velocidade, de `AUTO_SCROLL_SPEEDS`. */
  readonly level: number;
  readonly fontSize: number;
  /** Muda com a música: outra música começa parada. */
  readonly resetKey: string;
}

export interface AutoScrollController {
  /** Sem os quadros da tela, a plataforma não oferece a rolagem. */
  readonly available: boolean;
  readonly active: boolean;
  start(): void;
  stop(): void;
  toggle(): void;
}

/**
 * Rolagem automática do modo músico (BR38): só começa quando a pessoa liga, e para no fim
 * da música, ao trocar de música e quando a tela pede (a pessoa mexeu na cifra).
 */
export function useAutoScroll({
  target,
  level,
  fontSize,
  resetKey,
}: AutoScrollOptions): AutoScrollController {
  const frames = useFrames();
  const [active, setActive] = useState(false);
  const [song, setSong] = useState(resetKey);
  if (song !== resetKey) {
    setSong(resetKey);
    setActive(false);
  }
  // A velocidade e a fonte mudam com a rolagem em curso, sem reiniciá-la.
  const latest = useRef({ target, level, fontSize });
  useEffect(() => {
    latest.current = { target, level, fontSize };
  });

  useEffect(() => {
    if (!active || !frames) return undefined;
    let last: number | null = null;
    // Frações de pixel acumuladas: numa velocidade lenta, cada quadro rola menos de 1 px.
    let carry = 0;
    const step = (time: number) => {
      const current = latest.current;
      if (last !== null) {
        carry += autoScrollDistance(time - last, current.level, current.fontSize);
        const whole = Math.floor(carry);
        if (whole > 0) {
          current.target.scrollBy(whole);
          carry -= whole;
        }
      }
      last = time;
      if (current.target.atEnd()) {
        setActive(false);
        return;
      }
      handle = frames.request(step);
    };
    let handle = frames.request(step);
    return () => frames.cancel(handle);
  }, [active, frames]);

  const available = frames !== undefined;
  const start = useCallback(() => setActive(available), [available]);
  const stop = useCallback(() => setActive(false), []);
  const toggle = useCallback(() => setActive((on) => available && !on), [available]);
  return { available, active, start, stop, toggle };
}
