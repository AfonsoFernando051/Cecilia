import { MOCK_IDS } from '@missa/api-client/mock';
import { act, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderCoreHook } from '../test/render-core-hook';
import { useSong } from './use-song';
import { useSongSubmission, type SongDraft } from './use-song-submission';

const { songs } = MOCK_IDS;
const draft: SongDraft = {
  title: 'Canção Nova',
  artists: ['Autor fictício'],
  originalKey: 'G',
  chordPro: '[G]Letra fictícia',
  moments: ['final'],
  seasons: [],
  themes: [],
  genres: [],
  youtube: '',
  spotify: '',
  authorized: true,
};

describe('useSongSubmission for a new song', () => {
  it('sends the artists that were filled in, linked to the ones already known', async () => {
    const { result, mock } = await renderCoreHook(() => useSongSubmission({ kind: 'new' }));

    const id = await act(() =>
      result.current.submit({
        ...draft,
        artists: ['coro exemplo (fictício)', '  ', 'Dupla Nova'],
      }),
    );

    const { song } = await mock.client.songs.get(id ?? '');
    expect(song.artist).toBe('Coro Exemplo (fictício) / Dupla Nova');
    expect(song.artists[0]?.id).toBe(MOCK_IDS.artists.choir);
  });

  it('sends the song to moderation and returns its id', async () => {
    const { result, mock } = await renderCoreHook(() => useSongSubmission({ kind: 'new' }));

    const id = await act(() => result.current.submit(draft));

    expect((await mock.client.songs.get(id ?? '')).song.status).toBe('pending');
  });

  it('sends the categories the song is marked for', async () => {
    const { result, mock } = await renderCoreHook(() => useSongSubmission({ kind: 'new' }));

    const id = await act(() =>
      result.current.submit({ ...draft, themes: ['animation', 'holy_spirit'] }),
    );

    expect((await mock.client.songs.get(id ?? '')).song.tags.themes).toEqual([
      'animation',
      'holy_spirit',
    ]);
  });

  it('sends the liturgical seasons the song is marked for', async () => {
    const { result, mock } = await renderCoreHook(() => useSongSubmission({ kind: 'new' }));

    const id = await act(() =>
      result.current.submit({ ...draft, themes: ['mass'], seasons: ['advent', 'lent'] }),
    );

    expect((await mock.client.songs.get(id ?? '')).song.tags.seasons).toEqual(['advent', 'lent']);
  });

  it('sends the notes of the melody only when the person knows both (BR54)', async () => {
    const { result, mock } = await renderCoreHook(() => useSongSubmission({ kind: 'new' }));

    const id = await act(() =>
      result.current.submit({ ...draft, melodyLowest: 57, melodyHighest: 74 }),
    );
    expect((await mock.client.songs.get(id ?? '')).latest.melody).toEqual({
      lowest: 57,
      highest: 74,
    });

    const refused = await act(() => result.current.submit({ ...draft, melodyLowest: 57 }));
    expect(refused).toBeNull();
    expect(result.current.errors).toEqual({
      melody: 'Informe as duas notas da melodia ou nenhuma.',
    });
  });

  it('explains missing fields without calling the server', async () => {
    const { result } = await renderCoreHook(() => useSongSubmission({ kind: 'new' }));

    const id = await act(() => result.current.submit({ ...draft, title: ' ', authorized: false }));

    expect(id).toBeNull();
    expect(result.current.errors).toEqual({
      title: 'Informe o título.',
      authorized: 'Confirme a autorização para enviar.',
    });
  });

  it('sends the links of the song, without the spaces around', async () => {
    const { result, mock } = await renderCoreHook(() => useSongSubmission({ kind: 'new' }));
    const youtube = 'https://youtu.be/abcDEF12_-3';

    const id = await act(() => result.current.submit({ ...draft, youtube: ` ${youtube} ` }));

    expect((await mock.client.songs.get(id ?? '')).song.links).toEqual({ youtube, spotify: null });
  });

  it('says what each link field accepts', async () => {
    const { result } = await renderCoreHook(() => useSongSubmission({ kind: 'new' }));

    const id = await act(() =>
      result.current.submit({
        ...draft,
        youtube: 'https://example.test/video',
        spotify: 'https://youtu.be/abcDEF12_-3',
      }),
    );

    expect(id).toBeNull();
    expect(result.current.errors).toEqual({
      youtube: 'Use um link https de vídeo do YouTube.',
      spotify: 'Use um link https de faixa do Spotify.',
    });
  });

  it('keeps the failure so the screen can show it', async () => {
    const { result, mock } = await renderCoreHook(() => useSongSubmission({ kind: 'new' }), {
      offline: true,
    });

    const id = await act(() => result.current.submit(draft));

    expect(id).toBeNull();
    expect(result.current.failure).toMatchObject({ kind: 'network' });
    expect(result.current.pending).toBe(false);
    mock.controls.set({ offline: false });
  });
});

describe('useSongSubmission for a new version', () => {
  const target = { kind: 'new-version', songId: songs.morningLight } as const;

  it('proposes the version, keeping the title and proposing artists, and refreshes the song', async () => {
    const { result } = await renderCoreHook(() => ({
      song: useSong(songs.morningLight),
      form: useSongSubmission(target),
    }));
    await waitFor(() => expect(result.current.song.data?.canPropose).toBe(true));

    const empty = await act(() => result.current.form.submit({ ...draft, artists: [] }));
    expect(empty).toBeNull();
    expect(result.current.form.errors.artists).toBeTruthy();
    const id = await act(() =>
      result.current.form.submit({
        ...draft,
        title: '',
        artists: ['Dupla Nova', 'Outra voz'],
        originalKey: 'A',
      }),
    );

    expect(id).toBe(songs.morningLight);
    await waitFor(() => expect(result.current.song.data?.proposed?.originalKey).toBe('A'));
    expect(result.current.song.data?.proposed?.proposedArtists).toEqual([
      'Dupla Nova',
      'Outra voz',
    ]);
  });

  it('proposes the moments, seasons and categories along with the version', async () => {
    const { result } = await renderCoreHook(() => ({
      song: useSong(songs.morningLight),
      form: useSongSubmission(target),
    }));
    await waitFor(() => expect(result.current.song.data?.canPropose).toBe(true));

    await act(() =>
      result.current.form.submit({ ...draft, moments: [], seasons: [], themes: ['adoration'] }),
    );

    await waitFor(() =>
      expect(result.current.song.data?.proposed?.proposedTags).toEqual({
        moments: [],
        seasons: [],
        themes: ['adoration'],
        genres: [],
      }),
    );
  });

  it('only asks for the sheet and the declaration', async () => {
    const { result } = await renderCoreHook(() => useSongSubmission(target));

    await act(() =>
      result.current.submit({ ...draft, title: '', chordPro: '', authorized: false }),
    );

    expect(Object.keys(result.current.errors).sort()).toEqual(['authorized', 'chordPro']);
  });

  it('reports a refused proposal', async () => {
    const { result } = await renderCoreHook(() => useSongSubmission(target), {
      userId: MOCK_IDS.users.bruno,
    });

    const id = await act(() => result.current.submit(draft));

    expect(id).toBeNull();
    expect(result.current.failure).toMatchObject({ kind: 'forbidden' });
  });
});
