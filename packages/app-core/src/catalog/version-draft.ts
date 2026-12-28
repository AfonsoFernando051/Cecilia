import type { MainSong, SheetKind, VersionChoice } from '@missa/domain';

/** O que a pessoa marcou: versão de outra música, com ou sem a principal já escolhida (BR58). */
export interface VersionDraft {
  readonly main: MainSong | null;
  readonly kind: SheetKind;
}

/** Marcou que é versão, mas não disse de qual música. */
export const lacksMainSong = (draft: VersionDraft | null | undefined): boolean =>
  draft?.main === null;

export const versionChoiceOf = (draft: VersionDraft | null | undefined): VersionChoice | null =>
  draft?.main ? { songId: draft.main.id, kind: draft.kind } : null;
