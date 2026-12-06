import type { CatalogSong, LiturgicalMoment } from '@missa/domain';

/** O que este módulo precisa do catálogo: o acervo público de um momento. */
export interface PublishedSongs {
  songsForMoment(moment: LiturgicalMoment): Promise<CatalogSong[]>;
}
