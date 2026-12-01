import { parseChordPro } from '@missa/chords';

export interface SongSubmissionFields {
  readonly title: string;
  readonly artist: string;
  readonly chordPro: string;
  /** Declaração de autorização para compartilhar (RF08). */
  readonly authorized: boolean;
}

export type SongSubmissionErrors = Partial<Record<keyof SongSubmissionFields, string>>;

function chordProError(source: string): string | null {
  if (!source.trim()) return 'Escreva a cifra.';
  const broken = parseChordPro(source).diagnostics.some((d) => d.severity === 'error');
  return broken ? 'Corrija os erros da cifra antes de enviar.' : null;
}

/** Cifra e declaração de direitos: o que toda submissão, nova ou não, precisa. */
export function validateVersionProposal(
  draft: Pick<SongSubmissionFields, 'chordPro' | 'authorized'>,
): SongSubmissionErrors {
  const errors: SongSubmissionErrors = {};
  const sheet = chordProError(draft.chordPro);
  if (sheet) errors.chordPro = sheet;
  if (!draft.authorized) errors.authorized = 'Confirme a autorização para enviar.';
  return errors;
}

export function validateSongSubmission(draft: SongSubmissionFields): SongSubmissionErrors {
  const errors: SongSubmissionErrors = {};
  if (!draft.title.trim()) errors.title = 'Informe o título.';
  if (!draft.artist.trim()) errors.artist = 'Informe o artista ou autor.';
  return { ...errors, ...validateVersionProposal(draft) };
}
