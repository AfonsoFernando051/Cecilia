import { musicianFontSizes } from '@missa/design-tokens';
import { act, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AUTO_SCROLL_SPEEDS, DEFAULT_AUTO_SCROLL_SPEED } from '../musician/auto-scroll';
import { renderCoreHook } from '../test/render-core-hook';
import type { ReadingInstrument, ReadingInstrumentStore } from './reading-instrument';
import { useSongArrangement, usePreferences } from './preferences';

function fakeStore(saved: Promise<ReadingInstrument | null>) {
  return {
    read: () => saved,
    write: vi.fn(async () => undefined),
  } satisfies ReadingInstrumentStore;
}

describe('the instrument of the musician mode (BR68)', () => {
  const open = (readingInstrument?: ReadingInstrumentStore) =>
    renderCoreHook(usePreferences, { services: { readingInstrument } });

  it('is the guitar until the person chooses, and works without a device store', async () => {
    const { result } = await open();
    expect(result.current.instrument).toBe('guitar');

    act(() => result.current.setInstrument('bass-5'));

    expect(result.current.instrument).toBe('bass-5');
  });

  it('opens with the instrument this device remembers', async () => {
    const { result } = await open(fakeStore(Promise.resolve('bass-4')));

    await waitFor(() => expect(result.current.instrument).toBe('bass-4'));
  });

  it('remembers the choice on this device', async () => {
    const store = fakeStore(Promise.resolve(null));
    const { result } = await open(store);

    act(() => result.current.setInstrument('bass-4'));

    expect(store.write).toHaveBeenCalledWith('bass-4');
  });

  it('keeps the choice made before the device answered', async () => {
    let answer: (value: ReadingInstrument) => void = () => undefined;
    const { result } = await open(fakeStore(new Promise((resolve) => (answer = resolve))));

    act(() => result.current.setInstrument('bass-5'));
    await act(async () => answer('bass-4'));

    expect(result.current.instrument).toBe('bass-5');
  });

  it('keeps reading when the device neither reads nor writes', async () => {
    const store: ReadingInstrumentStore = {
      read: () => Promise.reject(new Error('bloqueado')),
      write: () => Promise.reject(new Error('bloqueado')),
    };
    const { result } = await open(store);

    await act(async () => result.current.setInstrument('bass-4'));

    expect(result.current.instrument).toBe('bass-4');
  });
});

describe('usePreferences', () => {
  it('starts at 18 px with chords and a dark musician theme', async () => {
    const { result } = await renderCoreHook(usePreferences);

    expect(result.current).toMatchObject({ fontSize: 18, showChords: true, stageTheme: 'dark' });
  });

  it('keeps the font size within the musician scale', async () => {
    const { result } = await renderCoreHook(usePreferences);

    for (let step = 0; step < 20; step += 1) act(() => result.current.changeFontSize(1));
    expect(result.current.fontSize).toBe(musicianFontSizes.at(-1));
    for (let step = 0; step < 20; step += 1) act(() => result.current.changeFontSize(-1));
    expect(result.current.fontSize).toBe(musicianFontSizes[0]);
  });

  it('stores and clears a personal key per item', async () => {
    const { result } = await renderCoreHook(usePreferences);

    act(() => result.current.setPersonalKey('item-1', 'A'));
    act(() => result.current.setPersonalKey('item-2', 'C'));
    act(() => result.current.setPersonalKey('item-1', null));

    expect(result.current.personalKeys).toEqual({ 'item-2': 'C' });
  });

  it('shows the chord diagrams of the musician mode until the person hides them', async () => {
    const { result } = await renderCoreHook(usePreferences);
    expect(result.current.showChordDiagrams).toBe(true);

    act(() => result.current.setShowChordDiagrams(false));

    expect(result.current).toMatchObject({ showChordDiagrams: false, showChords: true });
  });

  it('shows the riffs of the musician mode until the person hides them (BR37)', async () => {
    const { result } = await renderCoreHook(usePreferences);
    expect(result.current.showRiffs).toBe(true);

    act(() => result.current.setShowRiffs(false));

    expect(result.current).toMatchObject({
      showRiffs: false,
      showChords: true,
      showChordDiagrams: true,
    });
  });

  it('remembers the auto scroll speed, within its levels (BR38)', async () => {
    const { result } = await renderCoreHook(usePreferences);
    expect(result.current.autoScrollSpeed).toBe(DEFAULT_AUTO_SCROLL_SPEED);

    act(() => result.current.changeAutoScrollSpeed(1));
    expect(result.current.autoScrollSpeed).toBe(DEFAULT_AUTO_SCROLL_SPEED + 1);
    for (let step = 0; step < 10; step += 1) act(() => result.current.changeAutoScrollSpeed(1));
    expect(result.current.autoScrollSpeed).toBe(AUTO_SCROLL_SPEEDS.length - 1);
    for (let step = 0; step < 10; step += 1) act(() => result.current.changeAutoScrollSpeed(-1));
    expect(result.current.autoScrollSpeed).toBe(0);
  });

  it('changes chord visibility and theme', async () => {
    const { result } = await renderCoreHook(usePreferences);

    act(() => result.current.setShowChords(false));
    act(() => result.current.setStageTheme('light'));

    expect(result.current).toMatchObject({ showChords: false, stageTheme: 'light' });
  });
});

it('keeps capo and sound key together between library and stage, isolated by song', async () => {
  const { result } = await renderCoreHook(() => ({
    song: useSongArrangement('a', 'G'),
    other: useSongArrangement('b', 'G'),
    preferences: usePreferences(),
  }));
  act(() => result.current.song.setReadingKey('A'));
  act(() => result.current.song.setCapo(2));
  expect(result.current.preferences.personalKeys['song:a']).toBe('A');
  expect(result.current.song.capo).toBe(2);
  expect(result.current.other.capo).toBe(0);
  act(() => result.current.song.setCapo(0));
  expect(result.current.song.readingKey).toBe('A');
});
