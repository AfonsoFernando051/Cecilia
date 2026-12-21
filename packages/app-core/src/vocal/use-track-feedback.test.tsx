import type { VocalProgress } from '@missa/domain';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ServicesProvider, type PlatformServices } from '../platform/services';
import { useTrackFeedback } from './use-track-feedback';

const services = {
  api: {} as PlatformServices['api'],
  apiMode: 'demo',
  clock: () => new Date(2026, 11, 21, 20),
  createId: () => 'id',
  hashContent: (content) => content,
  openLink: () => Promise.resolve(),
} satisfies PlatformServices;

function setup(progress: VocalProgress = {}, practiced = 360) {
  const save = vi.fn();
  const view = renderHook(
    () => useTrackFeedback({ track: 'range', progress, practiced, total: 360, save }),
    {
      wrapper: ({ children }) => (
        <ServicesProvider services={services}>{children}</ServicesProvider>
      ),
    },
  );
  return { ...view, save };
}

const TUNING = { level: 1, comfortable: 0, countedOn: null };

describe('useTrackFeedback', () => {
  it('waits for the person to say how it was', () => {
    const { result, save } = setup();
    expect(result.current.outcome).toBeNull();
    expect(save).not.toHaveBeenCalled();
  });

  it('records the answer once, without touching the other tracks', () => {
    const { result, save } = setup({ tuning: TUNING });

    act(() => result.current.answer('comfortable'));
    act(() => result.current.answer('comfortable'));

    expect(result.current.outcome).toBe('counted');
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith({
      tuning: TUNING,
      range: { level: 0, comfortable: 1, countedOn: '2026-12-21' },
    });
  });

  it('does not count what was mostly skipped', () => {
    const { result } = setup({}, 20);
    act(() => result.current.answer('comfortable'));
    expect(result.current.outcome).toBe('too-short');
  });
});
