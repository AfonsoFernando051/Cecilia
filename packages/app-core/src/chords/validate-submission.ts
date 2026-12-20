import type { Messages } from '@missa/i18n';
import { parseChordPro } from '@missa/chords';
import {
  artistCredit,
  checkSongLinks,
  cleanArtistNames,
  MAX_ARTIST_CREDIT_LENGTH,
  type MediaProvider,
} from '@missa/domain';

export interface SongSubmissionFields {
  readonly title: string;
  /** Um campo por artista; os em branco não contam. */
  readonly artists: readonly string[];
  readonly chordPro: string;
  /** Onde ouvir a música; em branco quando não há (BR19). */
  readonly youtube?: string;
  readonly spotify?: string;
  /** Declaração de autorização para compartilhar (RF08). */
  readonly authorized: boolean;
}

export type SongSubmissionErrors = Partial<Record<keyof SongSubmissionFields, string>>;

function chordProError(source: string, t: Messages): string | null {
  if (!source.trim()) return t.submission.missingSheet;
  const broken = parseChordPro(source).diagnostics.some((d) => d.severity === 'error');
  return broken ? t.submission.brokenSheet : null;
}

/** Um campo de cada vez, para apontar os dois quando os dois estão errados. */
function linkErrors(
  draft: Pick<SongSubmissionFields, MediaProvider>,
  t: Messages,
): SongSubmissionErrors {
  const errors: SongSubmissionErrors = {};
  for (const provider of ['youtube', 'spotify'] satisfies MediaProvider[]) {
    if (!checkSongLinks({ [provider]: draft[provider] }).ok) {
      errors[provider] = t.media.invalidLink[provider];
    }
  }
  return errors;
}

/** Cifra, declaração de direitos e links, se vierem: o que toda submissão, nova ou não, precisa. */
export function validateVersionProposal(
  draft: Pick<SongSubmissionFields, 'chordPro' | 'authorized' | 'youtube' | 'spotify'> & {
    artists?: readonly string[];
  },
  t: Messages,
): SongSubmissionErrors {
  const errors: SongSubmissionErrors = {};
  if (draft.artists) {
    const names = cleanArtistNames(draft.artists);
    if (names.length === 0) errors.artists = t.submission.missingArtist;
    else if (artistCredit(names).length > MAX_ARTIST_CREDIT_LENGTH) {
      errors.artists = t.submission.artistsTooLong;
    }
  }
  const sheet = chordProError(draft.chordPro, t);
  if (sheet) errors.chordPro = sheet;
  if (!draft.authorized) errors.authorized = t.submission.missingAuthorization;
  return { ...errors, ...linkErrors(draft, t) };
}

export function validateSongSubmission(
  draft: SongSubmissionFields,
  t: Messages,
): SongSubmissionErrors {
  const errors: SongSubmissionErrors = {};
  if (!draft.title.trim()) errors.title = t.submission.missingTitle;
  return { ...errors, ...validateVersionProposal(draft, t) };
}
