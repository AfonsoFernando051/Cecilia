import { MOCK_IDS } from '@missa/api-client/mock';
import { act, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderCoreHook } from '../test/render-core-hook';
import { usePersonalNote } from './use-personal-note';

const { morningLight } = MOCK_IDS.songs;

describe('usePersonalNote (BR71)', () => {
  it('writes, changes and removes the reminder of the person', async () => {
    const { result, mock } = await renderCoreHook(() => usePersonalNote(morningLight));
    await waitFor(() => expect(result.current.canWrite).toBe(true));

    act(() => result.current.edit());
    act(() => result.current.write('nota longa'));
    act(() => result.current.save());
    await waitFor(() => expect(result.current.text).toBe('nota longa'));
    expect(result.current.draft).toBeNull();

    act(() => result.current.edit());
    act(() => result.current.write(' '));
    act(() => result.current.save());
    await waitFor(() => expect(result.current.text).toBe(''));
    expect(await mock.client.songNotes.list()).toEqual([]);
  });

  it('shows what came in the copy, only to read, while the server does not answer', async () => {
    const { result } = await renderCoreHook(() => usePersonalNote(morningLight, 'da cópia'), {
      offline: true,
    });

    expect(result.current.text).toBe('da cópia');
    expect(result.current.canWrite).toBe(false);
  });

  it('prefers the server to an old copy', async () => {
    const { result } = await renderCoreHook(() => usePersonalNote(morningLight, 'antiga'));

    await waitFor(() => expect(result.current.text).toBe(''));
  });

  it('keeps what was written when it could not be saved', async () => {
    const { result, mock } = await renderCoreHook(() => usePersonalNote(morningLight));
    await waitFor(() => expect(result.current.canWrite).toBe(true));
    act(() => result.current.edit());
    act(() => result.current.write('nota longa'));
    mock.controls.set({ offline: true });

    act(() => result.current.save());

    await waitFor(() => expect(result.current.failure).toBeTruthy());
    expect(result.current.draft).toBe('nota longa');
  });

  it('has nothing for who is not signed in', async () => {
    const { result } = await renderCoreHook(() => usePersonalNote(morningLight), { userId: null });

    expect([result.current.text, result.current.canWrite]).toEqual(['', false]);
  });
});
