/**
 * Geometria do mostrador do afinador, a mesma na web e no app: um arco de 180° em que o
 * ponteiro vai de −50 cents (à esquerda) a +50 cents (à direita), com 0 em cima.
 */

/** O mostrador vai de −50 a +50 cents; além disso, o ponteiro fica na ponta e o número diz o resto. */
export const DIAL_SCALE_CENTS = 50;
/** A faixa do afinado marcada no arco: ±5 cents, onde a leitura entra em afinado (ADR-033). */
export const DIAL_IN_TUNE_CENTS = 5;
const TICK_STEP_CENTS = 5;
const MAJOR_STEP_CENTS = 25;
const HALF_TURN = 90;

/** Ângulo do ponteiro em graus: 0 em cima, negativo para a esquerda (abaixo da nota). */
export function dialAngle(cents: number): number {
  const clamped = Math.max(-DIAL_SCALE_CENTS, Math.min(DIAL_SCALE_CENTS, cents));
  return (clamped / DIAL_SCALE_CENTS) * HALF_TURN;
}

export interface DialTick {
  readonly cents: number;
  readonly angle: number;
  /** Traço longo: centro, quartos e pontas. */
  readonly major: boolean;
  /** Dentro da faixa do afinado. */
  readonly inTune: boolean;
}

/** Os traços do mostrador, de 5 em 5 cents. */
export function dialTicks(): readonly DialTick[] {
  const count = (2 * DIAL_SCALE_CENTS) / TICK_STEP_CENTS + 1;
  return Array.from({ length: count }, (_value, index) => {
    const cents = -DIAL_SCALE_CENTS + index * TICK_STEP_CENTS;
    return {
      cents,
      angle: dialAngle(cents),
      major: cents % MAJOR_STEP_CENTS === 0,
      inTune: Math.abs(cents) <= DIAL_IN_TUNE_CENTS,
    };
  });
}

export interface DialPoint {
  readonly x: number;
  readonly y: number;
}

/** Ponto do arco no ângulo dado (0 em cima, positivo para a direita), a `radius` do centro. */
export function dialPoint(angle: number, radius: number, center: DialPoint): DialPoint {
  const radians = (angle * Math.PI) / 180;
  return { x: center.x + radius * Math.sin(radians), y: center.y - radius * Math.cos(radians) };
}
