import { MOCK_IDS } from '@missa/api-client/mock';
import { act, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderCoreHook } from '../test/render-core-hook';
import { useSongSubmission } from './use-song-submission';
import { useVersionProposal } from './use-version-proposal';

const { songs, users } = MOCK_IDS;
const proposal = {
  title: '',
  artists: [],
  originalKey: 'G',
  chordPro: '[G]Nova letra fictícia',
  moments: [],
  seasons: [],
  themes: [],
  youtube: '',
  spotify: '',
  authorized: true,
} as const;

describe('useVersionProposal', () => {
  it('opens for the author of a published song', async () => {
    const { result } = await renderCoreHook(() => useVersionProposal(songs.morningLight));

    expect(result.current.state).toBe('loading');
    await waitFor(() => expect(result.current.state).toBe('ready'));
  });

  it('blocks who did not submit the song', async () => {
    const { result } = await renderCoreHook(() => useVersionProposal(songs.morningLight), {
      userId: users.bruno,
    });

    await waitFor(() => expect(result.current.state).toBe('not-allowed'));
  });

  it('closes once a proposal is sent and then waits for moderation', async () => {
    const { result } = await renderCoreHook(() => ({
      access: useVersionProposal(songs.morningLight),
      form: useSongSubmission({ kind: 'new-version', songId: songs.morningLight }),
    }));
    await waitFor(() => expect(result.current.access.state).toBe('ready'));

    await act(() => result.current.form.submit(proposal));

    await waitFor(() => expect(result.current.access.state).toBe('in-moderation'));
  });

  it('reports songs the user cannot see and retries', async () => {
    const { result, mock } = await renderCoreHook(() => useVersionProposal('nope'), {
      offline: true,
    });
    await waitFor(() => expect(result.current.state).toBe('error'));

    mock.controls.set({ offline: false });
    act(() => {
      if (result.current.state === 'error') result.current.retry();
    });

    await waitFor(() =>
      expect(result.current).toMatchObject({ state: 'error', error: { kind: 'not_found' } }),
    );
  });
});
