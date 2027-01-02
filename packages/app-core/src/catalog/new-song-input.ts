import type { SongSubmission } from '@missa/api-client';
import { checkMelody, checkSongLinks, cleanArtistNames, NO_LINKS } from '@missa/domain';
import type { SongDraft } from './song-draft';
import { versionChoiceOf } from './version-draft';

/** Já conferidas na validação; ausentes quando a pessoa não sabe. */
export function melodyOf({ melodyLowest, melodyHighest }: SongDraft) {
  const melody = checkMelody(melodyLowest, melodyHighest);
  return melody.ok && melody.value ? { melody: melody.value } : {};
}

/** O pedido de envio de uma música nova, a partir de um rascunho já validado. */
export function newSongInput(draft: SongDraft): SongSubmission {
  const { title, artists, chordPro, originalKey, moments, seasons, themes, genres } = draft;
  const links = checkSongLinks({ youtube: draft.youtube, spotify: draft.spotify });
  const versionOf = versionChoiceOf(draft.versionOf);
  return {
    title,
    artists: cleanArtistNames(artists),
    chordPro,
    originalKey,
    ...melodyOf(draft),
    moments,
    seasons,
    themes,
    genres,
    links: links.ok ? links.value : NO_LINKS,
    ...(versionOf ? { versionOf } : {}),
  };
}
