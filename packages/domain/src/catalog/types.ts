import type { LiturgicalMoment, LiturgicalSeason } from '../liturgy/types';

export type SongStatus = 'published' | 'pending' | 'removed';

export interface SongTags {
  readonly moments: readonly LiturgicalMoment[];
  /** Vazio significa adequada a qualquer tempo. */
  readonly seasons: readonly LiturgicalSeason[];
  readonly celebrations: readonly string[];
}

export interface CatalogSong {
  readonly id: string;
  readonly title: string;
  readonly artist: string;
  readonly status: SongStatus;
  readonly submittedBy?: string;
  readonly tags: SongTags;
}

/** Pendente até a moderação aprovar; só então entra em repertórios e downloads. */
export type VersionStatus = 'published' | 'pending';

/** Versão imutável de uma música (BR06). */
export interface SongVersion {
  readonly id: string;
  readonly songId: string;
  readonly revision: number;
  readonly chordPro: string;
  readonly originalKey: string;
  readonly createdAt: string;
  readonly status: VersionStatus;
}

export interface Viewer {
  readonly userId: string;
  readonly isModerator: boolean;
}
