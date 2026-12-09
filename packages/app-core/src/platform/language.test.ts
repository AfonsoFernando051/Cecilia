import { ApiError } from '@missa/api-client';
import { MOCK_IDS } from '@missa/api-client/mock';
import { pseudoMessages, ptBR } from '@missa/i18n';
import { act, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { IdentityProviderError } from '../auth/identity-provider';
import {
  demoAccountRole,
  describeGoogleSignInError,
  describeInvitationError,
  describePasswordProblem,
  describeResetError,
  describeSignInError,
  describeSignUpError,
} from '../auth/messages';
import { useListenLinks } from '../catalog/use-listen-links';
import { useSongSubmission } from '../catalog/use-song-submission';
import { describeDiagnostic } from '../chords/describe-diagnostic';
import { describeCopyNotice } from '../downloads/copy-notice';
import { describeDownloadFailure } from '../downloads/describe-failure';
import { describeError } from '../errors/describe-error';
import { useErrorDescription } from '../errors/use-error-description';
import { eventTimezoneOptions } from '../events/event-draft';
import { formatEventHours } from '../events/event-time';
import { useEventSubmission } from '../events/use-event-submission';
import { useFormatEventDate } from '../events/use-format-event-date';
import { useLocationSuggestions } from '../events/use-location-suggestions';
import { useMinistryDetail } from '../ministries/use-ministry-detail';
import { describeRights } from '../moderation/describe-rights';
import { useModerationActions } from '../moderation/moderation';
import { useSongLinksEditor } from '../moderation/use-song-links-editor';
import { useSongReport } from '../moderation/use-song-report';
import { useDeleteAccount } from '../session/use-delete-account';
import { useSignOut } from '../session/use-sign-out';
import { useChordSheetImport } from '../sheet-import/use-chord-sheet-import';
import { renderCoreHook } from '../test/render-core-hook';

const t = pseudoMessages(ptBR);
const services = { messages: t };
const { ministries, members, songs } = MOCK_IDS;

/** Todo texto do catálogo sai marcado; o que vier sem marca foi escrito no código. */
const marked = expect.stringMatching(/^⟦.*⟧$/s) as unknown as string;

describe('shared texts in another language', () => {
  it('describes API errors', () => {
    const kinds = [
      'network',
      'forbidden',
      'unauthorized',
      'not_found',
      'conflict',
      'validation',
      'rate_limited',
      'unavailable',
      'server',
    ] as const;
    const errors = [
      ...kinds.map((kind) => new ApiError(kind)),
      new ApiError('validation', 'transposition-not-allowed'),
      new ApiError('validation', 'invalid-youtube-link'),
      new Error('boom'),
    ];

    for (const error of errors) {
      expect(describeError(error, t)).toMatchObject({ title: marked, message: marked });
    }
  });

  it('describes access errors', () => {
    const offline = new ApiError('network');
    const texts = [
      demoAccountRole('user-ana', t),
      describeSignInError(new ApiError('unauthorized'), t),
      describeSignInError(offline, t),
      describeSignUpError(new ApiError('conflict'), t),
      describePasswordProblem('1', t),
      describePasswordProblem('a'.repeat(200), t),
      describeGoogleSignInError(new IdentityProviderError('no_account'), t),
      describeGoogleSignInError(new Error('boom'), t),
      describeGoogleSignInError(new ApiError('conflict', 'email_in_use'), t),
      describeResetError(new ApiError('validation', 'invalid_reset_token'), t),
      describeInvitationError(new ApiError('conflict'), t),
    ];

    expect(texts).toEqual(texts.map(() => marked));
  });

  it('describes sheets, downloads, authorizations and event times', () => {
    const rights = describeRights(
      {
        grantor: 'Autor',
        evidence: 'E-mail',
        attribution: null,
        territory: ['world'],
        expiresOn: '2027-06-30',
        uses: { display: true, transposition: true, offline: true, pdfExport: true },
      },
      t,
    );
    const texts = [
      describeDiagnostic({ code: 'unclosed-chord', severity: 'error', line: 3 }, t),
      describeDownloadFailure('storage', t),
      describeCopyNotice({ eventId: 'e', eventTitle: 'Missa', reason: 'access_revoked' }, t),
      describeCopyNotice({ eventId: 'e', eventTitle: 'Missa', reason: 'content_withdrawn' }, t),
      rights.attribution,
      rights.territory,
      rights.term,
      ...rights.uses,
      eventTimezoneOptions('America/Manaus', t)[0]?.label ?? '',
      formatEventHours('2026-12-06T22:00:00.000Z', 'America/Sao_Paulo', '16:00', t),
    ];

    expect(texts).toEqual(texts.map(() => marked));
  });

  it('writes the period of a retreat and the hint about errors', async () => {
    const { result } = await renderCoreHook(
      () => ({
        date: useFormatEventDate(),
        error: useErrorDescription(new ApiError('network')),
      }),
      { services: { ...services, apiMode: 'real' } },
    );

    expect(result.current.date('2026-12-11T22:00:00.000Z', 'America/Sao_Paulo', '2026-12-13')).toBe(
      '⟦Sexta-feira, 11 de dezembro a domingo, 13 de dezembro⟧',
    );
    expect(result.current.error.message).toEqual(marked);
  });

  it('labels the listening links and says when one does not open', async () => {
    const { result } = await renderCoreHook(
      () => useListenLinks({ youtube: 'https://youtu.be/abcDEF12_-3', spotify: null }),
      { services: { ...services, openLink: () => Promise.reject(new Error('sem app')) } },
    );

    expect(result.current?.actions[0]?.label).toEqual(marked);
    // Nas listas o nome diz de qual música é, sem remendar o rótulo já traduzido.
    expect(result.current?.actions[0]?.nameFor('Luz')).toBe('⟦Abrir Luz no YouTube⟧');
    await act(() => result.current?.actions[0]?.open());

    expect(result.current?.failure).toEqual(marked);
  });

  it('points at what is missing in a new song, event, report or decision', async () => {
    const { result } = await renderCoreHook(
      () => ({
        song: useSongSubmission({ kind: 'new' }),
        event: useEventSubmission({ kind: 'new', ministryId: ministries.parish }),
        report: useSongReport(songs.morningLight),
        decision: useModerationActions(songs.pending),
        links: useSongLinksEditor(songs.morningLight, { youtube: 'não é link', spotify: null }),
      }),
      { services },
    );

    await act(async () => {
      await result.current.song.submit({
        title: '',
        artists: [''],
        originalKey: 'G',
        chordPro: '',
        moments: [],
        seasons: [],
        themes: [],
        youtube: 'x',
        spotify: 'x',
        authorized: false,
      });
      await result.current.event.submit({
        type: 'retreat',
        title: '',
        date: '',
        endDate: '',
        endTime: '',
        time: '',
        location: '',
        timezone: 'America/Sao_Paulo',
      });
      await result.current.report.send(' ');
      await result.current.decision.approve('versao', {
        grantor: '',
        evidence: '',
        attribution: '',
        territory: '',
        expiresOn: '',
        noTerm: false,
        uses: { display: false, transposition: false, offline: false, pdfExport: false },
      });
      await result.current.links.save();
    });

    const texts = [
      ...Object.values(result.current.song.errors),
      ...Object.values(result.current.event.errors),
      result.current.report.error,
      ...Object.values(result.current.decision.errors),
      ...Object.values(result.current.links.errors),
    ];
    expect(texts.length).toBeGreaterThan(15);
    expect(texts).toEqual(texts.map(() => marked));
  });

  it('explains a refused sign out, deletion and change of the last administrator', async () => {
    const { result, mock } = await renderCoreHook(
      () => ({
        out: useSignOut(),
        deletion: useDeleteAccount(),
        ministry: useMinistryDetail(ministries.parish),
      }),
      { services },
    );
    mock.client.session.signOut = () => Promise.reject(new ApiError('network'));
    mock.client.session.requestAccountDeletion = () => Promise.reject(new ApiError('server'));

    await act(async () => {
      await result.current.out.signOut();
      await result.current.deletion.requestDeletion('qualquer');
      await result.current.ministry.run((api) =>
        api.ministries.applyChange(ministries.parish, {
          kind: 'revoke-member',
          memberId: members.ana,
        }),
      );
    });

    const texts = [
      result.current.out.error,
      result.current.deletion.error,
      result.current.ministry.failure,
    ];
    expect(texts).toEqual(texts.map(() => marked));
  });

  it('announces suggested places', async () => {
    const { result } = await renderCoreHook(
      () => useLocationSuggestions({ ministryId: ministries.parish, text: '', enabled: true }),
      { services },
    );

    await waitFor(() => expect(result.current.suggestions.length).toBeGreaterThan(0));

    expect(result.current.announcement).toEqual(marked);
  });

  it('reports the result of a PDF import', async () => {
    const { result } = await renderCoreHook(() => useChordSheetImport(), { services });
    const message = () => ('message' in result.current.state ? result.current.state.message : '');
    const file = { name: 'cifra.pdf', size: 100 };

    await act(() => result.current.importPdf({ ...file, size: 6 * 1024 * 1024 }, async () => []));
    expect(message()).toEqual(marked);

    await act(() => result.current.importPdf(file, async () => []));
    expect(message()).toEqual(marked);

    await act(() => result.current.importPdf(file, () => Promise.reject(new Error('x'))));
    expect(message()).toEqual(marked);
  });
});
