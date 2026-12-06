import { MOCK_IDS } from '@missa/api-client/mock';
import { act, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useSong } from '../catalog/use-song';
import { renderCoreHook } from '../test/render-core-hook';
import {
  useIsModerator,
  useModerationActions,
  useModerationCase,
  useModerationQueue,
} from './moderation';
import type { ApprovalFields } from './rights-form';
import { useSongReport } from './use-song-report';

const { songs, users } = MOCK_IDS;
const asModerator = { userId: users.carla };
const versionId = `${songs.pending}-v1`;
const fields: ApprovalFields = {
  grantor: 'Autor fictício, titular da obra',
  evidence: 'Autorização fictícia por escrito',
  attribution: 'Letra e música de Autor fictício.',
  territory: 'BR',
  expiresOn: '',
  noTerm: true,
  uses: { display: true, transposition: true, offline: true, pdfExport: false },
};

describe('useIsModerator', () => {
  it('is true only for global moderators', async () => {
    const moderator = await renderCoreHook(() => useIsModerator(), asModerator);
    const member = await renderCoreHook(() => useIsModerator());

    await waitFor(() => expect(moderator.result.current).toBe(true));
    expect(member.result.current).toBe(false);
  });
});

describe('moderation queue and case', () => {
  it('loads what is waiting', async () => {
    const { result } = await renderCoreHook(
      () => ({ queue: useModerationQueue(), found: useModerationCase(songs.pending) }),
      asModerator,
    );

    await waitFor(() => expect(result.current.queue.data?.submissions).toHaveLength(1));
    await waitFor(() => expect(result.current.found.data?.pending?.id).toBe(versionId));
  });
});

describe('useModerationActions', () => {
  const setup = () =>
    renderCoreHook(
      () => ({ queue: useModerationQueue(), actions: useModerationActions(songs.pending) }),
      asModerator,
    );

  it('approves with evidence and refreshes the queue', async () => {
    const { result } = await setup();
    await waitFor(() => expect(result.current.queue.data?.submissions).toHaveLength(1));

    const done = await act(() => result.current.actions.approve(versionId, fields));

    expect(done).toBe(true);
    await waitFor(() => expect(result.current.queue.data?.submissions).toEqual([]));
  });

  it('asks for the evidence and the confirmation of the display before approving (BR05)', async () => {
    const { result } = await setup();

    const done = await act(() =>
      result.current.actions.approve(versionId, {
        ...fields,
        evidence: ' ',
        uses: { ...fields.uses, display: false },
      }),
    );

    expect(done).toBe(false);
    expect(result.current.actions.errors).toEqual({
      evidence: 'Informe a evidência da autorização.',
      display: 'Confirme que a autorização cobre a exibição da letra e da cifra.',
    });
  });

  it('records the whole authorization that was filled in', async () => {
    const { result, mock } = await setup();

    await act(() =>
      result.current.actions.approve(versionId, {
        ...fields,
        territory: 'br, pt',
        expiresOn: '2099-12-31',
        noTerm: false,
        uses: { ...fields.uses, transposition: false },
      }),
    );

    expect((await mock.client.moderation.get(songs.pending)).rights).toMatchObject({
      territory: ['BR', 'PT'],
      expiresOn: '2099-12-31',
      uses: { transposition: false, offline: true },
    });
  });

  it.each(['reject', 'takeDown', 'dismissReports'] as const)(
    'asks for a reason before %s',
    async (action) => {
      const { result } = await setup();

      const done = await act(() =>
        action === 'reject'
          ? result.current.actions.reject(versionId, ' ')
          : result.current.actions[action](' '),
      );

      expect(done).toBe(false);
      expect(result.current.actions.errors).toEqual({ reason: 'Informe o motivo.' });
    },
  );

  it('rejects with a reason', async () => {
    const { result, mock } = await setup();

    await act(() => result.current.actions.reject(versionId, 'Sem autorização'));

    expect((await mock.client.moderation.queue()).history[0]?.action).toBe('version-rejected');
  });

  it('dismisses reports and takes a song down', async () => {
    const { result, mock } = await renderCoreHook(
      () => useModerationActions(songs.reported),
      asModerator,
    );

    await act(() => result.current.dismissReports('Conferido'));
    await act(() => result.current.takeDown('Sem autorização'));

    expect((await mock.client.moderation.queue()).history.map((entry) => entry.action)).toEqual([
      'song-taken-down',
      'reports-dismissed',
    ]);
  });

  it('keeps the failure so the screen can show it', async () => {
    const { result } = await renderCoreHook(() => useModerationActions(songs.pending));

    const done = await act(() => result.current.approve(versionId, fields));

    expect(done).toBe(false);
    expect(result.current.failure).toMatchObject({ kind: 'forbidden' });
    expect(result.current.pending).toBe(false);
  });
});

describe('useSongReport', () => {
  it('sends a report and marks the song as reported', async () => {
    const { result } = await renderCoreHook(() => ({
      song: useSong(songs.morningLight),
      report: useSongReport(songs.morningLight),
    }));
    await waitFor(() => expect(result.current.song.data?.reportedByMe).toBe(false));

    const done = await act(() => result.current.report.send('Conferir a autorização'));

    expect(done).toBe(true);
    await waitFor(() => expect(result.current.song.data?.reportedByMe).toBe(true));
  });

  it('asks for a reason', async () => {
    const { result } = await renderCoreHook(() => useSongReport(songs.morningLight));

    const done = await act(() => result.current.send(''));

    expect(done).toBe(false);
    expect(result.current.error).toBe('Informe o motivo.');
  });

  it('keeps the failure of a report', async () => {
    const { result } = await renderCoreHook(() => useSongReport(songs.morningLight), {
      offline: true,
    });

    await act(() => result.current.send('motivo'));

    expect(result.current.failure).toMatchObject({ kind: 'network' });
  });
});
