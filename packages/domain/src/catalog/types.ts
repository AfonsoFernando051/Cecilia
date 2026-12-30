import type { LiturgicalMoment, LiturgicalSeason } from '../liturgy/types';
import type { SongLinks } from './media-links';
import type { SongGenre, SongTheme } from './themes';
import type { ArtistRef } from './artists';
import type { MelodyRange } from './melody';
import type { VersionOf } from './song-group';

export type SongStatus = 'published' | 'pending' | 'rejected' | 'removed';

export interface SongTags {
  readonly moments: readonly LiturgicalMoment[];
  /** Vazio significa adequada a qualquer tempo. */
  readonly seasons: readonly LiturgicalSeason[];
  /** Categorias para além da missa, como Animação e Adoração; vazio quando não há. */
  readonly themes: readonly SongTheme[];
  /** Gêneros, como rock e sertanejo, só em Resenha/Fraternidade (BR83); vazio quando não há. */
  readonly genres: readonly SongGenre[];
  readonly celebrations: readonly string[];
}

/** O que se marca numa música. Celebrações ficam de fora: não há fonte aprovada (DEM-005). */
export type SongTagging = Pick<SongTags, 'moments' | 'seasons' | 'themes'> & {
  /** Ausente quando vem de um app anterior aos gêneros: os da música ficam como estão (BR83). */
  readonly genres?: SongTags['genres'];
};

export interface CatalogSong {
  readonly id: string;
  readonly title: string;
  /** O crédito como foi enviado; os artistas ligados à música estão em `artists`. */
  readonly artist: string;
  readonly artists: readonly ArtistRef[];
  readonly status: SongStatus;
  readonly submittedBy?: string;
  readonly tags: SongTags;
  /** Onde ouvir a música: vale para todas as versões dela (BR19). */
  readonly links: SongLinks;
  /** Ausente quando a música é a principal (BR58). */
  readonly versionOf?: VersionOf;
}

/** Pendente até a moderação aprovar; só então entra em repertórios e downloads. */
export type VersionStatus = 'published' | 'pending' | 'rejected';

/** Versão imutável de uma música (BR06). */
export interface SongVersion {
  readonly id: string;
  readonly songId: string;
  readonly revision: number;
  readonly chordPro: string;
  readonly originalKey: string;
  /** As notas extremas da melodia, no tom original; ausente quando ninguém informou (BR54). */
  readonly melody?: MelodyRange;
  readonly createdAt: string;
  readonly status: VersionStatus;
  /** Explicação do moderador; só quem vê a versão recusada a recebe. */
  readonly rejectionReason?: string;
  /**
   * Links propostos junto com a versão: só valem na música quando a moderação aprova (BR19).
   * Um serviço sem link aqui não muda o link que a música já tem.
   */
  readonly proposedLinks?: SongLinks;
  readonly proposedArtists?: readonly string[];
  /**
   * Momentos, tempos e categorias propostos com a versão: substituem os da música só quando a
   * moderação aprova (BR21). Ausente quando a versão não propôs mudar as marcações.
   */
  readonly proposedTags?: SongTagging;
}

export interface Viewer {
  readonly userId: string;
  readonly isModerator: boolean;
}
