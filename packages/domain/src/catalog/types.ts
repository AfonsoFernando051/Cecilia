import type { LiturgicalMoment, LiturgicalSeason } from '../liturgy/types';
import type { SongLinks } from './media-links';
import type { SongTheme } from './themes';
import type { ArtistRef } from './artists';

export type SongStatus = 'published' | 'pending' | 'rejected' | 'removed';

export interface SongTags {
  readonly moments: readonly LiturgicalMoment[];
  /** Vazio significa adequada a qualquer tempo. */
  readonly seasons: readonly LiturgicalSeason[];
  /** Categorias para além da missa, como Animação e Adoração; vazio quando não há. */
  readonly themes: readonly SongTheme[];
  readonly celebrations: readonly string[];
}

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
  readonly createdAt: string;
  readonly status: VersionStatus;
  /** Explicação do moderador; só quem vê a versão recusada a recebe. */
  readonly rejectionReason?: string;
  /** Atribuição que o titular exige ao exibir a obra (DEM-004); só em versões publicadas. */
  readonly attribution?: string;
  /**
   * Links propostos junto com a versão: só valem na música quando a moderação aprova (BR19).
   * Um serviço sem link aqui não muda o link que a música já tem.
   */
  readonly proposedLinks?: SongLinks;
}

export interface Viewer {
  readonly userId: string;
  readonly isModerator: boolean;
}
