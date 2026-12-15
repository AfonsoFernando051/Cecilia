import { describe, expect, it } from 'vitest';
import {
  AUTO_SCROLL_SPEEDS,
  DEFAULT_AUTO_SCROLL_SPEED,
  autoScrollDistance,
  stepAutoScrollSpeed,
} from './auto-scroll';

describe('auto scroll speeds (BR38)', () => {
  it('go from slow to fast, starting in the middle', () => {
    expect([...AUTO_SCROLL_SPEEDS]).toEqual([...AUTO_SCROLL_SPEEDS].sort((a, b) => a - b));
    expect(AUTO_SCROLL_SPEEDS).toHaveLength(5);
    expect(DEFAULT_AUTO_SCROLL_SPEED).toBe(2);
  });

  it('step one level at a time, within the edges', () => {
    expect(stepAutoScrollSpeed(2, 1)).toBe(3);
    expect(stepAutoScrollSpeed(2, -1)).toBe(1);
    expect(stepAutoScrollSpeed(0, -1)).toBe(0);
    expect(stepAutoScrollSpeed(AUTO_SCROLL_SPEEDS.length - 1, 1)).toBe(
      AUTO_SCROLL_SPEEDS.length - 1,
    );
  });
});

/** Um segundo de leitura, em passos de 100 ms como os quadros da tela. */
const oneSecond = (level: number, fontSize: number) =>
  Array.from({ length: 10 }, () => autoScrollDistance(100, level, fontSize)).reduce(
    (sum, step) => sum + step,
  );

describe('autoScrollDistance', () => {
  it('moves the speed of the level per second at the 18 px font', () => {
    expect(oneSecond(2, 18)).toBeCloseTo(AUTO_SCROLL_SPEEDS[2]);
    expect(oneSecond(4, 18)).toBeCloseTo(AUTO_SCROLL_SPEEDS[4]);
  });

  it('keeps the same pace of lines with a larger or smaller font', () => {
    expect(oneSecond(2, 36)).toBeCloseTo(2 * AUTO_SCROLL_SPEEDS[2]);
    expect(oneSecond(2, 9)).toBeCloseTo(AUTO_SCROLL_SPEEDS[2] / 2);
  });

  it('does not jump after a long pause, such as a tab in the background', () => {
    expect(autoScrollDistance(5000, 2, 18)).toBe(autoScrollDistance(100, 2, 18));
  });

  it('does not move backwards nor with an unknown level', () => {
    expect(autoScrollDistance(-16, 2, 18)).toBe(0);
    expect(autoScrollDistance(16, 99, 18)).toBe(autoScrollDistance(16, 4, 18));
    expect(autoScrollDistance(16, -1, 18)).toBe(autoScrollDistance(16, 0, 18));
  });
});
