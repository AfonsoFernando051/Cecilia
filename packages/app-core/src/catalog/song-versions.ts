import type { OtherVersion, SongDetail } from '@missa/api-client';
import { parseChordPro, withoutRiffs } from '@missa/chords';
import type { Messages } from '@missa/i18n';

/** O que a tela da música mostra: a cifra dela ou só a letra, que sai da cifra. */
export type SheetView = 'sheet' | 'lyrics';

/** A própria música, como uma linha entre as versões dela. */
export const ownVersion = ({ song, latest }: SongDetail): OtherVersion => ({
  songId: song.id,
  title: song.title,
  artist: song.artist,
  principal: !song.versionOf,
  kind: song.versionOf?.kind ?? 'complete',
  originalKey: latest.originalKey,
});

/** Todas as versões da música, ela inclusive, com a principal primeiro (BR58). */
export function songVersions(detail: SongDetail): OtherVersion[] {
  const own = ownVersion(detail);
  const [first, ...others] = detail.otherVersions;
  return first?.principal ? [first, own, ...others] : [own, ...detail.otherVersions];
}

/** Um riff ou uma cifra sem texto não têm letra para mostrar sozinha. */
export const hasLyrics = ({ latest }: SongDetail): boolean =>
  withoutRiffs(parseChordPro(latest.chordPro)).sections.some(({ lines }) =>
    lines.some(
      (line) => line.kind === 'lyrics' && line.segments.some(({ lyric }) => lyric.trim() !== ''),
    ),
  );

/** O que foi pedido, que pode vir do endereço. */
export const sheetView = (detail: SongDetail, asked: string | null | undefined): SheetView =>
  asked === 'lyrics' && hasLyrics(detail) ? 'lyrics' : 'sheet';

export interface VersionOption {
  /** A música que abre, ou `lyrics` para a letra da que já está aberta. */
  readonly value: string;
  readonly label: string;
}

/** O que o campo "Versões" lista: as versões que existem e, se houver letra, só ela (BR58). */
export function versionOptions(detail: SongDetail, t: Messages): VersionOption[] {
  const { song } = detail;
  const versions = songVersions(detail).map(
    ({ songId, title, artist, principal, kind, originalKey }) => ({
      value: songId,
      label: [
        title === song.title ? artist : `${title}, ${artist}`,
        principal ? t.versions.principal : t.versions.kinds[kind],
        t.library.originalKey(originalKey),
      ].join(' · '),
    }),
  );
  return hasLyrics(detail)
    ? [...versions, { value: 'lyrics', label: t.versions.lyrics }]
    : versions;
}
