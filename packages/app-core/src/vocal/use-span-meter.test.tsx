import { syntheticVoice } from '@missa/chords/testing';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  ServicesProvider,
  type MicrophoneSource,
  type PlatformServices,
} from '../platform/services';
import { fakeMicrophone, fakeVisibility } from '../test/fake-microphone';
import { useSpanMeter } from './use-span-meter';

function setup(microphone: MicrophoneSource | undefined) {
  const services = {
    api: {} as PlatformServices['api'],
    apiMode: 'demo',
    clock: () => new Date(0),
    createId: () => 'id',
    hashContent: (content) => content,
    openLink: () => Promise.resolve(),
    appVisibility: fakeVisibility().port,
    microphone,
  } satisfies PlatformServices;
  const onMeasured = vi.fn();
  const view = renderHook(() => useSpanMeter(onMeasured), {
    wrapper: ({ children }) => <ServicesProvider services={services}>{children}</ServicesProvider>,
  });
  return { ...view, onMeasured };
}

const sing = (microphone: ReturnType<typeof fakeMicrophone>, midi: number) =>
  act(() =>
    syntheticVoice({ pitchAt: () => midi, seconds: 1 }).forEach((block) =>
      microphone.last().deliver(block),
    ),
  );

describe('useSpanMeter', () => {
  it('measures the lowest note, then the highest, and lets the microphone go', async () => {
    const microphone = fakeMicrophone();
    const { result, onMeasured } = setup(microphone.source);
    expect(result.current).toMatchObject({ available: true, side: null });
    expect(microphone.start).not.toHaveBeenCalled();

    act(() => result.current.start());
    await act(async () => microphone.last().allow());
    sing(microphone, 48);
    sing(microphone, 45);
    sing(microphone, 50);
    expect(result.current).toMatchObject({ side: 'lowest', extreme: 45, current: 50 });

    act(() => result.current.confirm());
    expect(result.current).toMatchObject({ side: 'highest', extreme: null, current: null });
    sing(microphone, 64);
    act(() => result.current.confirm());

    expect(onMeasured).toHaveBeenCalledWith({ lowest: 45, highest: 64 });
    expect(result.current.side).toBeNull();
    expect(microphone.last().stop).toHaveBeenCalledTimes(1);
  });

  it('does not go on before hearing a held note', async () => {
    const microphone = fakeMicrophone();
    const { result, onMeasured } = setup(microphone.source);
    act(() => result.current.start());
    await act(async () => microphone.last().allow());

    act(() => result.current.confirm());

    expect(result.current.side).toBe('lowest');
    expect(onMeasured).not.toHaveBeenCalled();
  });

  it('forgets a note that was not the voice, and searches the same part again', async () => {
    const microphone = fakeMicrophone();
    const { result } = setup(microphone.source);
    act(() => result.current.start());
    await act(async () => microphone.last().allow());
    sing(microphone, 41);
    expect(result.current.extreme).toBe(41);

    act(() => result.current.redo());
    expect(result.current).toMatchObject({ side: 'lowest', extreme: null, current: null });
    sing(microphone, 48);

    expect(result.current.extreme).toBe(48);
    expect(microphone.start).toHaveBeenCalledTimes(1);
  });

  it('gives up without measuring anything', async () => {
    const microphone = fakeMicrophone();
    const { result, onMeasured } = setup(microphone.source);
    act(() => result.current.start());
    await act(async () => microphone.last().allow());

    act(() => result.current.cancel());

    expect(result.current.side).toBeNull();
    expect(onMeasured).not.toHaveBeenCalled();
    expect(microphone.last().stop).toHaveBeenCalledTimes(1);
  });

  it('says why the microphone did not open, and tries again', async () => {
    const microphone = fakeMicrophone();
    const { result } = setup(microphone.source);
    act(() => result.current.start());
    await act(async () => microphone.last().refuse('denied'));
    expect(result.current).toMatchObject({ status: 'failed', failure: 'denied' });

    act(() => result.current.start());
    expect(microphone.start).toHaveBeenCalledTimes(2);
  });

  it('is not offered without a microphone, nor where the app does not use it for singing', () => {
    expect(setup(undefined).result.current.available).toBe(false);
    const silencing = { ...fakeMicrophone().source, silencesPlayback: true };
    expect(setup(silencing).result.current.available).toBe(false);
  });
});
