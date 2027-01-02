import { parseChord, type ChosenShapes } from '@missa/chords';
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderCoreHook } from '../test/render-core-hook';
import { parseChosenShapes, useChordShapes } from './chord-shapes';
import type { ChoiceStore } from './choice-store';

function chordOf(symbol: string) {
  const chord = parseChord(symbol);
  if (!chord) throw new Error(`acorde inválido no teste: ${symbol}`);
  return chord;
}

function fakeStore(saved: Promise<ChosenShapes | null>) {
  return {
    read: () => saved,
    write: vi.fn(async (_shapes: ChosenShapes) => undefined),
  } satisfies ChoiceStore<ChosenShapes>;
}

describe('the chosen chord shapes (BR86)', () => {
  const open = (chordShapes?: ChoiceStore<ChosenShapes>) =>
    renderCoreHook(useChordShapes, { services: { chordShapes } });

  it('changes the shape of a chord, and works without a device store', async () => {
    const { result } = await open();
    expect(result.current.chosen).toEqual({});

    await act(async () => result.current.showNextShape?.(chordOf('E')));

    expect(Object.values(result.current.chosen)).toEqual(['x-x-2-4-5-4']);
  });

  it('opens with the shapes this device remembers', async () => {
    const { result } = await open(fakeStore(Promise.resolve({ a: 'x' })));

    await waitFor(() => expect(result.current.chosen).toEqual({ a: 'x' }));
  });

  it('remembers every choice, also of quick touches', async () => {
    const store = fakeStore(Promise.resolve(null));
    const { result } = await open(store);

    await act(async () => {
      result.current.showNextShape?.(chordOf('E'));
      result.current.showNextShape?.(chordOf('A'));
    });

    expect(Object.keys(result.current.chosen)).toHaveLength(2);
    expect(store.write).toHaveBeenLastCalledWith(result.current.chosen);
  });

  it('adds the choice made before the device answered to the ones it kept', async () => {
    let answer: (value: ChosenShapes) => void = () => undefined;
    const store = fakeStore(new Promise((resolve) => (answer = resolve)));
    const { result } = await open(store);

    act(() => result.current.showNextShape?.(chordOf('E')));
    await act(async () => answer({ a: 'x' }));

    expect(result.current.chosen).toMatchObject({ a: 'x' });
    expect(Object.keys(result.current.chosen)).toHaveLength(2);
    expect(store.write).toHaveBeenCalledWith(result.current.chosen);
  });

  it('keeps the choice in this visit when the device neither reads nor writes', async () => {
    const { result } = await open({
      read: () => Promise.reject(new Error('bloqueado')),
      write: () => Promise.reject(new Error('bloqueado')),
    });

    await act(async () => result.current.showNextShape?.(chordOf('E')));

    expect(Object.keys(result.current.chosen)).toHaveLength(1);
  });

  it('offers no change to a component shown without the app around it', () => {
    const { result } = renderHook(useChordShapes);

    expect(result.current).toEqual({ chosen: {}, showNextShape: null });
  });
});

describe('parseChosenShapes', () => {
  it('reads what was stored', () => {
    expect(parseChosenShapes('{"a":"x-0"}')).toEqual({ a: 'x-0' });
  });

  it.each([null, '', 'x', '[]', 'null', '3', '{"a":1}'])('ignores %j', (stored) => {
    expect(parseChosenShapes(stored)).toBeNull();
  });
});
