import type { Messages } from '@missa/i18n';
import { findLookalikes } from '@missa/domain';

/**
 * O que mostrar além do título para que cada música da lista se distinga: o artista, se o
 * título se repete; versão e tom da versão publicada, se também o artista se repete; e, se nem
 * isso as separa (ou a lista não o diz, como nas sugestões), a posição entre elas e uma prévia
 * da cifra.
 */
export interface SongDistinction {
  readonly artist: string | null;
  readonly version: { readonly revision: number; readonly key: string } | null;
  readonly option: { readonly position: number; readonly count: number } | null;
  readonly preview: boolean;
}

interface ListedSong {
  readonly id: string;
  readonly title: string;
  readonly artist: string;
  /** Resumo da versão publicada, que a busca do catálogo traz. */
  readonly current?: { readonly originalKey: string; readonly revision: number };
}

const NOTHING: SongDistinction = { artist: null, version: null, option: null, preview: false };

const sameVersion = (one: ListedSong['current'], other: ListedSong['current']) =>
  one !== undefined &&
  other !== undefined &&
  one.revision === other.revision &&
  one.originalKey === other.originalKey;

export function distinguishSongs(
  songs: readonly ListedSong[],
): ReadonlyMap<string, SongDistinction> {
  const lookalikes = findLookalikes(songs);
  const byId = new Map(songs.map((song) => [song.id, song]));
  return new Map(
    songs.map((song) => {
      const { titleShared, twins } = lookalikes.get(song.id) ?? { titleShared: false, twins: [] };
      const artist = titleShared ? song.artist : null;
      if (twins.length < 2) return [song.id, { ...NOTHING, artist }];
      const others = twins.filter((id) => id !== song.id).map((id) => byId.get(id)?.current);
      const told =
        song.current !== undefined &&
        others.every((other) => other !== undefined && !sameVersion(song.current, other));
      const { current } = song;
      return [
        song.id,
        {
          artist,
          version: current ? { revision: current.revision, key: current.originalKey } : null,
          option: told ? null : { position: twins.indexOf(song.id) + 1, count: twins.length },
          preview: !told,
        },
      ];
    }),
  );
}

function detailsOf(distinction: SongDistinction, t: Messages): string[] {
  const { artist, version, option } = distinction;
  return [
    ...(artist ? [t.lookalikes.byArtist(artist)] : []),
    ...(version ? [t.lookalikes.version(version.revision), t.lookalikes.key(version.key)] : []),
    ...(option ? [t.lookalikes.option(option.position, option.count)] : []),
  ];
}

/** Nome do botão de escolha, único na lista. */
export function chooseSongLabel(
  song: ListedSong,
  distinction: SongDistinction | undefined,
  t: Messages,
): string {
  const details = detailsOf(distinction ?? NOTHING, t);
  return details.length === 0
    ? t.songPicker.chooseSong(song.title)
    : t.songPicker.chooseSongWith(song.title, details);
}

/** Nomes do botão que abre a prévia e da região em que ela aparece, únicos na lista. */
export function previewLabels(
  song: ListedSong,
  distinction: SongDistinction | undefined,
  t: Messages,
): { readonly toggle: string; readonly region: string } {
  const details = detailsOf(distinction ?? NOTHING, t);
  return {
    toggle: t.lookalikes.showPreviewOf(song.title, details),
    region: t.lookalikes.previewOf(song.title, details),
  };
}

/** Linha visível de versão e tom (e posição), só para as cifras que se confundem. */
export function songFactsLine(
  distinction: SongDistinction | undefined,
  t: Messages,
): string | null {
  if (!distinction?.version && !distinction?.option) return null;
  const { version, option } = distinction;
  return t.lookalikes.facts([
    ...(version ? [t.lookalikes.versionAndKey(version.revision, version.key)] : []),
    ...(option ? [t.lookalikes.option(option.position, option.count)] : []),
  ]);
}
