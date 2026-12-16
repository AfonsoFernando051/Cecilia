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

/**
 * Quanto o dedo pode andar num toque sem que conte como arrastar a cifra. É a folga que o
 * Android usa para distinguir toque de arrasto (8 dp), com sobra para o dedo no palco.
 */
export const TOUCH_SLOP_PX = 12;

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
  /** O dedo pousou na cifra: a rolagem espera, sem desligar. */
  hold(): void;
  /**
   * O dedo saiu, depois de andar `moved` pixels. Um toque segue rolando; um arrasto de
   * verdade é a pessoa assumindo a leitura, e a rolagem para.
   */
  release(moved: number): void;
}

/**
 * Rolagem automática do modo músico (BR38): só começa quando a pessoa liga, e para no fim
 * da música, ao trocar de música e quando a pessoa arrasta a cifra; um toque não a para.
 */
export function useAutoScroll({
  target,
  level,
  fontSize,
  resetKey,
}: AutoScrollOptions): AutoScrollController {
  const frames = useFrames();
  const [active, setActive] = useState(false);
  const [held, setHeld] = useState(false);
  const [song, setSong] = useState(resetKey);
  if (song !== resetKey) {
    setSong(resetKey);
    setActive(false);
    setHeld(false);
  }
  // A velocidade e a fonte mudam com a rolagem em curso, sem reiniciá-la.
  const latest = useRef({ target, level, fontSize });
  useEffect(() => {
    latest.current = { target, level, fontSize };
  });

  useEffect(() => {
    if (!active || held || !frames) return undefined;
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
  }, [active, held, frames]);

  const available = frames !== undefined;
  const start = useCallback(() => {
    setHeld(false);
    setActive(available);
  }, [available]);
  const stop = useCallback(() => setActive(false), []);
  const toggle = useCallback(() => setActive((on) => available && !on), [available]);
  const hold = useCallback(() => setHeld(true), []);
  const release = useCallback((moved: number) => {
    setHeld(false);
    if (Math.abs(moved) > TOUCH_SLOP_PX) setActive(false);
  }, []);
  return { available, active, start, stop, toggle, hold, release };
}
