import { createMockApiClient } from '@missa/api-client/mock';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { FrameScheduler } from '../platform/services';
import { renderWrapper } from '../test/wrapper';
import { AUTO_SCROLL_SPEEDS, DEFAULT_AUTO_SCROLL_SPEED } from './auto-scroll';
import { TOUCH_SLOP_PX, useAutoScroll, type AutoScrollTarget } from './use-auto-scroll';

/** Quadros da tela que o teste avança à mão. */
function fakeFrames() {
  let queue: { id: number; callback: (time: number) => void }[] = [];
  let sequence = 0;
  let now = 0;
  const frames: FrameScheduler = {
    request(callback) {
      sequence += 1;
      queue.push({ id: sequence, callback });
      return sequence;
    },
    cancel(handle) {
      queue = queue.filter((frame) => frame.id !== handle);
    },
  };
  /** Avança `count` quadros de `ms` cada. */
  const advance = (count: number, ms = 1000 / 60) => {
    for (let i = 0; i < count; i += 1) {
      now += ms;
      const due = queue;
      queue = [];
      act(() => due.forEach((frame) => frame.callback(now)));
    }
  };
  return { frames, advance, pending: () => queue.length };
}

/** Cifra de `height` pixels além da tela. */
function fakeSheet(height = 10_000) {
  const steps: number[] = [];
  const target: AutoScrollTarget = {
    scrollBy: (pixels) => steps.push(pixels),
    atEnd: () => steps.reduce((sum, step) => sum + step, 0) >= height,
  };
  return { target, steps, scrolled: () => steps.reduce((sum, step) => sum + step, 0) };
}

function setup(props: { level?: number; fontSize?: number; height?: number } = {}) {
  const screen = fakeFrames();
  const sheet = fakeSheet(props.height);
  const wrapper = renderWrapper(createMockApiClient({ latencyMs: 0 }), { frames: screen.frames });
  const view = renderHook(
    ({ level, fontSize, resetKey }) =>
      useAutoScroll({ target: sheet.target, level, fontSize, resetKey }),
    {
      wrapper,
      initialProps: {
        level: props.level ?? DEFAULT_AUTO_SCROLL_SPEED,
        fontSize: props.fontSize ?? 18,
        resetKey: 'song-1',
      },
    },
  );
  return { ...screen, ...sheet, view };
}

describe('useAutoScroll (BR38)', () => {
  it('stays still until the person turns it on', () => {
    const { view, advance, scrolled, pending } = setup();

    advance(120);

    expect(view.result.current.active).toBe(false);
    expect(scrolled()).toBe(0);
    expect(pending()).toBe(0);
  });

  it('scrolls at the chosen speed, in whole pixels', () => {
    const { view, advance, steps, scrolled } = setup();

    act(() => view.result.current.start());
    advance(61);

    expect(view.result.current.active).toBe(true);
    expect(scrolled()).toBeCloseTo(AUTO_SCROLL_SPEEDS[DEFAULT_AUTO_SCROLL_SPEED], -0.5);
    expect(steps.every((step) => Number.isInteger(step) && step >= 1)).toBe(true);
  });

  it('keeps the fractions of a slow speed instead of losing them', () => {
    const { view, advance, scrolled } = setup({ level: 0 });

    act(() => view.result.current.start());
    advance(601);

    expect(scrolled()).toBeGreaterThanOrEqual(AUTO_SCROLL_SPEEDS[0] * 10 - 1);
  });

  it('follows a new speed and font size while it runs', () => {
    const { view, advance, scrolled } = setup({ level: 0 });
    act(() => view.result.current.start());
    advance(61);
    const slow = scrolled();

    view.rerender({ level: 4, fontSize: 36, resetKey: 'song-1' });
    advance(60);

    expect(scrolled() - slow).toBeCloseTo(AUTO_SCROLL_SPEEDS[4] * 2, -1);
  });

  it('turns itself off at the end of the song', () => {
    const { view, advance, scrolled, pending } = setup({ height: 5 });

    act(() => view.result.current.start());
    advance(120);

    expect(view.result.current.active).toBe(false);
    expect(scrolled()).toBe(5);
    expect(pending()).toBe(0);
  });

  it('stops when asked, and the toggle turns it on and off', () => {
    const { view, advance, scrolled } = setup();
    act(() => view.result.current.toggle());
    advance(30);
    act(() => view.result.current.toggle());
    const stopped = scrolled();

    advance(60);

    expect(view.result.current.active).toBe(false);
    expect(scrolled()).toBe(stopped);
    act(() => view.result.current.start());
    act(() => view.result.current.stop());
    expect(view.result.current.active).toBe(false);
  });

  it('waits while a finger rests on the sheet and goes on after a tap', () => {
    const { view, advance, scrolled } = setup();
    act(() => view.result.current.start());
    advance(30);

    act(() => view.result.current.hold());
    const held = scrolled();
    advance(60);
    expect(scrolled()).toBe(held);
    expect(view.result.current.active).toBe(true);

    // Um toque mexe o dedo uns poucos pixels: não é a pessoa assumindo a leitura.
    act(() => view.result.current.release(TOUCH_SLOP_PX - 1));
    advance(30);
    expect(view.result.current.active).toBe(true);
    expect(scrolled()).toBeGreaterThan(held);
  });

  it('stops when the finger really drags the sheet', () => {
    const { view, advance, scrolled } = setup();
    act(() => view.result.current.start());
    advance(30);

    act(() => view.result.current.hold());
    act(() => view.result.current.release(-(TOUCH_SLOP_PX + 1)));
    const stopped = scrolled();
    advance(60);

    expect(view.result.current.active).toBe(false);
    expect(scrolled()).toBe(stopped);
  });

  it('ignores touches while it is off', () => {
    const { view, advance, scrolled } = setup();

    act(() => view.result.current.hold());
    act(() => view.result.current.release(0));
    advance(30);

    expect(view.result.current.active).toBe(false);
    expect(scrolled()).toBe(0);
  });

  it('stops when the song changes', () => {
    const { view, advance, scrolled } = setup();
    act(() => view.result.current.start());
    advance(30);

    view.rerender({ level: DEFAULT_AUTO_SCROLL_SPEED, fontSize: 18, resetKey: 'song-2' });
    const changed = scrolled();
    advance(60);

    expect(view.result.current.active).toBe(false);
    expect(scrolled()).toBe(changed);
  });

  it('leaves no frame behind when the screen closes', () => {
    const { view, pending } = setup();
    act(() => view.result.current.start());

    view.unmount();

    expect(pending()).toBe(0);
  });

  it('is unavailable where the platform gives no screen frames', () => {
    const sheet = fakeSheet();
    const wrapper = renderWrapper(createMockApiClient({ latencyMs: 0 }));
    const { result } = renderHook(
      () => useAutoScroll({ target: sheet.target, level: 2, fontSize: 18, resetKey: 'song-1' }),
      { wrapper },
    );

    expect(result.current.available).toBe(false);
    act(() => result.current.start());
    expect(result.current.active).toBe(false);
  });
});
