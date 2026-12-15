/**
 * Velocidades da rolagem automática do modo músico, em pixels por segundo com a fonte de
 * 18 px (BR38). Com a fonte maior, a cifra passa no mesmo ritmo de linhas.
 */
export const AUTO_SCROLL_SPEEDS = [6, 9, 13, 18, 25] as const;

/** Começa no meio, para a pessoa acelerar ou frear a partir dali. */
export const DEFAULT_AUTO_SCROLL_SPEED = 2;

const BASE_FONT_SIZE = 18;
/** Um intervalo maior que este é pausa (aba em segundo plano, aparelho ocupado), não leitura. */
const LONGEST_STEP_MS = 100;

const lastLevel = AUTO_SCROLL_SPEEDS.length - 1;
const clampLevel = (level: number) => Math.min(lastLevel, Math.max(0, level));

export function stepAutoScrollSpeed(level: number, step: -1 | 1): number {
  return clampLevel(level + step);
}

/** Quanto rolar em `elapsedMs`, no nível escolhido e com a fonte em uso. */
export function autoScrollDistance(elapsedMs: number, level: number, fontSize: number): number {
  const elapsed = Math.min(Math.max(0, elapsedMs), LONGEST_STEP_MS);
  const speed =
    AUTO_SCROLL_SPEEDS[clampLevel(level)] ?? AUTO_SCROLL_SPEEDS[DEFAULT_AUTO_SCROLL_SPEED];
  const perSecond = speed * (fontSize / BASE_FONT_SIZE);
  return (perSecond * elapsed) / 1000;
}
