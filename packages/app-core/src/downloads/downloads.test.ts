import { MOCK_IDS } from '@missa/api-client/mock';
import { canOpenOffline, isUpdateAvailable } from '@missa/sync';
import { act, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderCoreHook } from '../test/render-core-hook';
import { TEST_NOW } from '../test/wrapper';
import { useDownloads } from './downloads';

const eventId = MOCK_IDS.events.sundayMass;

describe('useDownloads', () => {
  it('downloads, detects a newer revision and removes the copy', async () => {
    const { result } = await renderCoreHook(useDownloads);

    await act(() => result.current.download(eventId));
    await waitFor(() => expect(result.current.stateOf(eventId).status).toBe('ready'));
    expect(canOpenOffline(result.current.stateOf(eventId), new Date(TEST_NOW))).toBe(true);
    expect((await result.current.readLocal(eventId))?.manifest.revision).toBe(1);

    act(() => result.current.notifyRemoteRevision(eventId, 2));
    expect(isUpdateAvailable(result.current.stateOf(eventId))).toBe(true);

    await act(() => result.current.remove(eventId));
    expect(result.current.stateOf(eventId).status).toBe('not_downloaded');
    expect(await result.current.readLocal(eventId)).toBeNull();
  });

  it('clears every local copy', async () => {
    const { result } = await renderCoreHook(useDownloads);
    await act(() => result.current.download(eventId));

    await act(() => result.current.clearAll());

    expect(result.current.states).toEqual({});
    expect(await result.current.readLocal(eventId)).toBeNull();
  });
});
