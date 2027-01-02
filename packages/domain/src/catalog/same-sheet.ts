import { artistKey, cleanArtistNames, splitArtistCredit } from './artists';
import { normalizeSearchText } from './search';
import type { SheetKind } from './song-group';
import type { CatalogSong } from './types';

type KnownSong = Pick<CatalogSong, 'title' | 'artist' | 'versionOf'>;

interface ComparedSong {
  readonly title: string;
  readonly artists: readonly string[];
  readonly versionOf?: { readonly kind: SheetKind } | null | undefined;
}

const titleKey = (title: string) => normalizeSearchText(title).replace(/\s+/g, ' ');
const creditKey = (names: readonly string[]) =>
  [...new Set(cleanArtistNames(names).map(artistKey))].sort().join('/');

/** Mesmo título: pode ser a mesma música ou outra com o mesmo nome, e só quem importa decide. */
export const isSameTitle = (song: Pick<KnownSong, 'title'>, title: string): boolean =>
  titleKey(song.title) === titleKey(title);

/** Mesmo título, mesmos artistas e mesmo tipo de versão: importar de novo duplicaria (BR87). */
export const isSameSheet = (song: KnownSong, imported: ComparedSong): boolean =>
  isSameTitle(song, imported.title) &&
  creditKey(splitArtistCredit(song.artist)) === creditKey(imported.artists) &&
  (song.versionOf?.kind ?? 'complete') === (imported.versionOf?.kind ?? 'complete');
