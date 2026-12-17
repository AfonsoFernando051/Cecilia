import { describe, expect, it } from 'vitest';
import { DIAL_SCALE_CENTS, dialAngle, dialPoint, dialTicks } from './tuner-dial';

describe('dialAngle', () => {
  it.each([
    [0, 0],
    [-25, -45],
    [12.5, 22.5],
    [50, 90],
  ])('turns the needle of %d cents to %d degrees', (cents, degrees) => {
    expect(dialAngle(cents)).toBe(degrees);
  });

  it.each([
    [-80, -90],
    [120, 90],
  ])('keeps the needle at the end beyond the scale (%d cents)', (cents, degrees) => {
    expect(dialAngle(cents)).toBe(degrees);
  });
});

describe('dialTicks', () => {
  it('marks every 5 cents, longer at the center, the quarters and the ends', () => {
    const ticks = dialTicks();

    expect(ticks).toHaveLength(2 * (DIAL_SCALE_CENTS / 5) + 1);
    expect(ticks.filter((tick) => tick.major).map((tick) => tick.cents)).toEqual([
      -50, -25, 0, 25, 50,
    ]);
    expect(ticks.find((tick) => tick.cents === 0)?.angle).toBe(0);
    expect(ticks.filter((tick) => tick.inTune).map((tick) => tick.cents)).toEqual([-5, 0, 5]);
  });
});

describe('dialPoint', () => {
  const center = { x: 160, y: 168 };

  it.each([
    [0, 160, 28],
    [90, 300, 168],
    [-90, 20, 168],
  ])('puts %d degrees on the arc', (angle, x, y) => {
    const point = dialPoint(angle, 140, center);

    expect(point.x).toBeCloseTo(x);
    expect(point.y).toBeCloseTo(y);
  });
});
