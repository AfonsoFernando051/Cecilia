import type { Messages } from '@missa/i18n';
import { parseChordPro } from '@missa/chords';
import {
  artistCredit,
  checkMelody,
  checkSongLinks,
  cleanArtistNames,
  MAX_ARTIST_CREDIT_LENGTH,
  type MediaProvider,
} from '@missa/domain';
import { lacksMainSong, type VersionDraft } from '../catalog/version-draft';

export interface SongSubmissionFields {
  readonly title: string;
  /** Um campo por artista; os em branco não contam. */
  readonly artists: readonly string[];
  readonly chordPro: string;
  /** Onde ouvir a música; em branco quando não há (BR19). */
  readonly youtube?: string;
  readonly spotify?: string;
  /** As notas extremas da melodia, em MIDI; as duas ou nenhuma (BR54). */
  readonly melodyLowest?: number | null;
  readonly melodyHighest?: number | null;
  /** Ausente quando a música é a principal (BR58). */
  readonly versionOf?: VersionDraft | null;
  /** Declaração de autorização para compartilhar (RF08). */
  readonly authorized: boolean;
}

type ErrorField = Exclude<keyof SongSubmissionFields, 'melodyLowest' | 'melodyHighest'> | 'melody';
export type SongSubmissionErrors = Partial<Record<ErrorField, string>>;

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
  draft: Pick<
    SongSubmissionFields,
    'chordPro' | 'authorized' | 'youtube' | 'spotify' | 'melodyLowest' | 'melodyHighest'
  > & {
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
  const melody = checkMelody(draft.melodyLowest, draft.melodyHighest);
  if (!melody.ok) errors.melody = t.melody.errors[melody.error];
  if (!draft.authorized) errors.authorized = t.submission.missingAuthorization;
  return { ...errors, ...linkErrors(draft, t) };
}

export function validateSongSubmission(
  draft: SongSubmissionFields,
  t: Messages,
): SongSubmissionErrors {
  const errors: SongSubmissionErrors = {};
  if (!draft.title.trim()) errors.title = t.submission.missingTitle;
  if (lacksMainSong(draft.versionOf)) errors.versionOf = t.versions.choice.missing;
  return { ...errors, ...validateVersionProposal(draft, t) };
}
