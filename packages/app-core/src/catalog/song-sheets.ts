import type { SongDetail } from '@missa/api-client';
import { parseChordPro, withoutRiffs } from '@missa/chords';
import { sheetsInUse, type SheetKind, type SongVersion } from '@missa/domain';
import type { SongDraft } from './use-song-submission';

/** O que se escolhe ver numa música: uma das cifras dela ou só a letra, que sai da completa. */
export type SheetView = SheetKind | 'lyrics';

export interface ShownSheet {
  readonly view: SheetView;
  readonly version: SongVersion;
  /** Sem acordes nem riffs. */
  readonly lyricsOnly: boolean;
}

const published = ({ versions, alternatives }: SongDetail) => [...versions, ...alternatives];

function hasLyrics({ chordPro }: SongVersion): boolean {
  return withoutRiffs(parseChordPro(chordPro)).sections.some(({ lines }) =>
    lines.some(
      (line) => line.kind === 'lyrics' && line.segments.some(({ lyric }) => lyric.trim() !== ''),
    ),
  );
}

/** As cifras em uso da música, a completa primeiro (BR58). */
export const songSheets = (detail: SongDetail): SongVersion[] => [
  detail.latest,
  ...sheetsInUse(detail.alternatives),
];

export const sheetViews = (detail: SongDetail): SheetView[] => [
  ...songSheets(detail).map(({ kind }) => kind),
  ...(hasLyrics(detail.latest) ? (['lyrics'] as const) : []),
];

/** A cifra pedida, que pode vir do endereço; a que a música não tem dá lugar à completa. */
export function shownSheet(detail: SongDetail, requested: string | null | undefined): ShownSheet {
  if (requested === 'lyrics' && hasLyrics(detail.latest)) {
    return { view: 'lyrics', version: detail.latest, lyricsOnly: true };
  }
  const version = songSheets(detail).find(({ kind }) => kind === requested) ?? detail.latest;
  return { view: version.kind, version, lyricsOnly: false };
}

/** A versão que um repertório guarda, em uso ou anterior, de qualquer tipo. */
export const publishedSheet = (detail: SongDetail, versionId: string): SongVersion | undefined =>
  published(detail).find(({ id }) => id === versionId);

/**
 * De onde parte a proposta de cada tipo: da que está em uso; sem ela, a simplificada parte da
 * completa, para só trocar os acordes, e o riff começa em branco.
 */
export function startingSheet(
  detail: SongDetail,
  kind: SheetKind,
): Pick<SongDraft, 'originalKey' | 'chordPro' | 'melodyLowest' | 'melodyHighest'> {
  const own = songSheets(detail).find((sheet) => sheet.kind === kind);
  const { originalKey, chordPro, melody } = own ?? detail.latest;
  const blank = !own && kind === 'riff';
  return {
    originalKey,
    chordPro: blank ? '' : chordPro,
    melodyLowest: blank ? null : (melody?.lowest ?? null),
    melodyHighest: blank ? null : (melody?.highest ?? null),
  };
}
