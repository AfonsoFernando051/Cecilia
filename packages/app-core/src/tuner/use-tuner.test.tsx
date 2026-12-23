import type { TunerMode } from '@missa/chords';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { useApi, ServicesProvider, type PlatformServices } from '../platform/services';
import { fakeMicrophone, fakeVisibility, sineBlocks } from '../test/fake-microphone';
import { renderCoreHook } from '../test/render-core-hook';
import { useTuner, useTunerAvailable, type TunerOptions } from './use-tuner';

const guitar: TunerMode = { kind: 'instrument', tuning: 'guitar', lockedString: null };
const chromatic: TunerMode = { kind: 'chromatic' };
const options: TunerOptions = { mode: guitar, referenceA4: 440 };

/** Um servidor que não pode ser tocado: o afinador funciona sem ele (BR27). */
const untouchableApi = new Proxy({} as PlatformServices['api'], {
  get: (_target, property) => {
    throw new Error(`the tuner must not use the API (${String(property)})`);
  },
});

function renderTuner(services: Partial<PlatformServices>, initial: TunerOptions = options) {
  const all: PlatformServices = {
    api: untouchableApi,
    apiMode: 'demo',
    clock: () => new Date(0),
    createId: () => 'id',
    hashContent: (content) => content,
    openLink: () => Promise.resolve(),
    ...services,
  };
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ServicesProvider services={all}>{children}</ServicesProvider>
  );
  return renderHook((current: TunerOptions) => useTuner(current), {
    wrapper,
    initialProps: initial,
  });
}

function setup({
  visible = true,
  withSettings = true,
  initial = options,
}: { visible?: boolean; withSettings?: boolean; initial?: TunerOptions } = {}) {
  const microphone = fakeMicrophone({ withSettings });
  const visibility = fakeVisibility(visible);
  const view = renderTuner(
    { microphone: microphone.source, appVisibility: visibility.port },
    initial,
  );
  return { microphone, visibility, ...view };
}

async function allow(microphone: ReturnType<typeof fakeMicrophone>) {
  await act(async () => microphone.last().allow());
}

function play(capture: { deliver: (block: never) => void }, frequency: number, seconds = 0.5) {
  act(() => {
    for (const block of sineBlocks({ frequency, seconds })) capture.deliver(block as never);
  });
}

describe('useTuner: availability', () => {
  it('is unavailable without a microphone', () => {
    const { result } = renderTuner({ appVisibility: fakeVisibility().port });

    expect(result.current.status).toEqual({ kind: 'unavailable' });
  });

  it('is unavailable without knowing when the app goes to the background', () => {
    const microphone = fakeMicrophone();
    const { result } = renderTuner({ microphone: microphone.source });

    expect(result.current.status).toEqual({ kind: 'unavailable' });
    expect(microphone.start).not.toHaveBeenCalled();
  });

  it('tells the screens whether the tuner can be offered', async () => {
    const microphone = fakeMicrophone();
    const visibility = fakeVisibility();

    const { result: without } = await renderCoreHook(useTunerAvailable);
    const { result: with_ } = await renderCoreHook(useTunerAvailable, {
      services: { microphone: microphone.source, appVisibility: visibility.port },
    });

    expect(without.current).toBe(false);
    expect(with_.current).toBe(true);
  });

  it('does not ask for the microphone while the tuner is not open', async () => {
    const microphone = fakeMicrophone();
    const visibility = fakeVisibility();

    await renderCoreHook(() => useApi(), {
      services: { microphone: microphone.source, appVisibility: visibility.port },
    });

    expect(microphone.start).not.toHaveBeenCalled();
  });
});

describe('useTuner: permission', () => {
  it('asks for the microphone when the tuner opens and listens once allowed', async () => {
    const { microphone, result } = setup();

    expect(microphone.start).toHaveBeenCalledTimes(1);
    expect(result.current.status).toEqual({ kind: 'starting' });

    await allow(microphone);

    expect(result.current.status).toEqual({ kind: 'listening', reading: { kind: 'waiting' } });
  });

  it.each(['denied', 'blocked', 'no-microphone', 'busy', 'unsupported', 'needs-gesture'] as const)(
    'shows the %s refusal',
    async (failure) => {
      const { microphone, result } = setup();

      await act(async () => microphone.last().refuse(failure));

      expect(result.current.status).toEqual({ kind: 'failed', failure });
    },
  );

  it('treats a capture that cannot even start as unsupported', async () => {
    const visibility = fakeVisibility();
    const microphone = { start: vi.fn(() => Promise.reject(new Error('no audio'))) };
    const { result } = renderTuner({ microphone, appVisibility: visibility.port });

    await act(async () => undefined);

    expect(result.current.status).toEqual({ kind: 'failed', failure: 'unsupported' });
  });

  it('asks again only when the person retries, inside the same tap', async () => {
    const { microphone, result } = setup();
    await act(async () => microphone.last().refuse('denied'));

    act(() => result.current.retry());

    expect(microphone.start).toHaveBeenCalledTimes(2);
    await allow(microphone);
    expect(result.current.status).toMatchObject({ kind: 'listening' });
  });

  it('keeps the open capture when retry comes while listening', async () => {
    const { microphone, result } = setup();
    await allow(microphone);

    act(() => result.current.retry());

    expect(microphone.start).toHaveBeenCalledTimes(1);
    expect(microphone.last().stop).not.toHaveBeenCalled();
    expect(result.current.status).toMatchObject({ kind: 'listening' });
  });

  it('does not ask again by itself when the app comes back after a refusal', async () => {
    const { microphone, visibility, result } = setup();
    await act(async () => microphone.last().refuse('denied'));

    act(() => visibility.hide());
    act(() => visibility.show());

    expect(microphone.start).toHaveBeenCalledTimes(1);
    expect(result.current.status).toEqual({ kind: 'failed', failure: 'denied' });
  });

  it('opens the device settings only when the microphone is blocked', async () => {
    const { microphone, result } = setup();
    await act(async () => microphone.last().refuse('denied'));
    expect(result.current.openSettings).toBeNull();

    act(() => result.current.retry());
    await act(async () => microphone.last().refuse('blocked'));
    await act(() => result.current.openSettings?.());

    expect(microphone.openSettings).toHaveBeenCalledTimes(1);
  });

  it('offers no settings where the platform cannot open them', async () => {
    const { microphone, result } = setup({ withSettings: false });

    await act(async () => microphone.last().refuse('blocked'));

    expect(result.current.openSettings).toBeNull();
  });
});

describe('useTuner: reading', () => {
  it('reads the string being played', async () => {
    const { microphone, result } = setup();
    await allow(microphone);

    play(microphone.last(), 110);

    const { status } = result.current;
    expect(status).toMatchObject({
      kind: 'listening',
      reading: { kind: 'note', note: 45, string: 1, inTune: true, sounding: true },
    });
    const reading = status.kind === 'listening' ? status.reading : null;
    expect(Math.abs(reading?.kind === 'note' ? reading.cents : 99)).toBeLessThan(1);
  });

  it('reads blocks that arrive while the permission is still settling', async () => {
    const { microphone, result } = setup();

    play(microphone.last(), 110);
    await allow(microphone);

    expect(result.current.status).toMatchObject({ reading: { note: 45 } });
  });

  it('starts over when the mode or the reference changes', async () => {
    const { microphone, result, rerender } = setup();
    await allow(microphone);
    play(microphone.last(), 110);

    rerender({ mode: chromatic, referenceA4: 442 });
    expect(result.current.status).toEqual({ kind: 'listening', reading: { kind: 'waiting' } });

    play(microphone.last(), 442);
    expect(result.current.status).toMatchObject({ reading: { note: 69, string: null } });
    expect(microphone.start).toHaveBeenCalledTimes(1);
  });

  it('uses 440 Hz when the saved reference is out of range', async () => {
    const { microphone, result } = setup({ initial: { mode: chromatic, referenceA4: 999 } });
    await allow(microphone);

    play(microphone.last(), 440);

    expect(result.current.status).toMatchObject({ reading: { note: 69, inTune: true } });
  });
});

describe('useTuner: stopping', () => {
  it('stops the microphone when the tuner closes', async () => {
    const { microphone, unmount } = setup();
    await allow(microphone);

    unmount();

    expect(microphone.last().stop).toHaveBeenCalledTimes(1);
  });

  it('stops a capture that opens after the tuner closed', async () => {
    const { microphone, unmount } = setup();

    unmount();
    await allow(microphone);

    expect(microphone.last().stop).toHaveBeenCalledTimes(1);
  });

  it('stops in the background and listens again when the app comes back', async () => {
    const { microphone, visibility, result } = setup();
    await allow(microphone);
    const first = microphone.last();
    play(first, 110);

    act(() => visibility.hide());

    expect(first.stop).toHaveBeenCalledTimes(1);
    expect(result.current.status).toEqual({ kind: 'paused' });

    act(() => visibility.show());
    await allow(microphone);

    expect(microphone.start).toHaveBeenCalledTimes(2);
    expect(result.current.status).toEqual({ kind: 'listening', reading: { kind: 'waiting' } });
  });

  it('waits for the app to be visible before asking', async () => {
    const { microphone, visibility, result } = setup({ visible: false });

    expect(microphone.start).not.toHaveBeenCalled();
    expect(result.current.status).toEqual({ kind: 'paused' });

    act(() => visibility.show());

    expect(microphone.start).toHaveBeenCalledTimes(1);
  });

  it('ignores blocks that arrive after their capture stopped', async () => {
    const { microphone, visibility, result } = setup();
    await allow(microphone);
    const stopped = microphone.last();
    act(() => visibility.hide());
    act(() => visibility.show());
    await allow(microphone);

    play(stopped, 110);

    expect(result.current.status).toEqual({ kind: 'listening', reading: { kind: 'waiting' } });
  });

  it.each([
    ['a refusal', (capture: { refuse: (failure: 'denied') => void }) => capture.refuse('denied')],
    ['a failure', (capture: { fail: () => void }) => capture.fail()],
  ] as const)('ignores %s from a capture that ended before answering', async (_answer, answer) => {
    const { microphone, visibility, result } = setup();
    const ended = microphone.last();
    act(() => visibility.hide());
    act(() => visibility.show());

    await act(async () => answer(ended as never));

    expect(result.current.status).toEqual({ kind: 'starting' });
    await allow(microphone);
    expect(result.current.status).toEqual({ kind: 'listening', reading: { kind: 'waiting' } });
  });
});

describe('useTuner: before the system asks for the microphone', () => {
  async function opened(willAsk: () => Promise<boolean>) {
    const microphone = fakeMicrophone({ willAsk });
    const visibility = fakeVisibility();
    const view = renderTuner({ microphone: microphone.source, appVisibility: visibility.port });
    await act(async () => undefined);
    return { microphone, visibility, ...view };
  }

  it('explains first and opens the microphone only on the tap', async () => {
    const { microphone, result } = await opened(async () => true);

    expect(result.current.status).toEqual({ kind: 'explaining' });
    expect(microphone.start).not.toHaveBeenCalled();

    act(() => result.current.retry());
    expect(microphone.start).toHaveBeenCalledTimes(1);
    expect(result.current.status).toEqual({ kind: 'starting' });
    await allow(microphone);
    expect(result.current.status.kind).toBe('listening');
  });

  it('keeps waiting for the tap after coming back from the background', async () => {
    const { microphone, visibility, result } = await opened(async () => true);

    act(() => visibility.hide());
    act(() => visibility.show());

    expect(result.current.status).toEqual({ kind: 'explaining' });
    expect(microphone.start).not.toHaveBeenCalled();
  });

  it('opens right away when the system will not ask', async () => {
    const { microphone } = await opened(async () => false);

    expect(microphone.start).toHaveBeenCalledTimes(1);
  });

  it('opens nothing until it knows whether the system will ask', async () => {
    const { microphone, result } = await opened(() => new Promise<boolean>(() => undefined));

    expect(result.current.status).toEqual({ kind: 'starting' });
    expect(microphone.start).not.toHaveBeenCalled();
  });

  it('explains when it cannot tell whether the system will ask', async () => {
    const { microphone, result } = await opened(() => Promise.reject(new Error('no answer')));

    expect(result.current.status).toEqual({ kind: 'explaining' });
    expect(microphone.start).not.toHaveBeenCalled();
  });

  it('explains a refusal after the tap, and asks again on the next one', async () => {
    const { microphone, result } = await opened(async () => true);
    act(() => result.current.retry());

    await act(async () => microphone.last().refuse('denied'));

    expect(result.current.status).toEqual({ kind: 'failed', failure: 'denied' });
    act(() => result.current.retry());
    expect(microphone.start).toHaveBeenCalledTimes(2);
  });
});
