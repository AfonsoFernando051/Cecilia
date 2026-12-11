import type { Credit, LinkProvider, SpotifyCandidate, YoutubeCandidate } from './recording-match';

/** O que um serviço devolveu para uma busca, já normalizado: a regra pode mudar sem nova busca. */
export type LinkCandidates = readonly YoutubeCandidate[] | readonly SpotifyCandidate[];

/** Uma música sem o link do serviço, com o que a busca anterior devolveu (`null`: nunca buscada). */
export interface QueueItem extends Credit {
  readonly id: string;
  candidates: LinkCandidates | null;
}

export interface LinkFillQueue {
  /** Músicas publicadas sem o link do serviço, em ordem de ID, depois de `afterId`. */
  next(provider: LinkProvider, afterId: string | null, limit: number): Promise<QueueItem[]>;
  count(provider: LinkProvider): Promise<{ withoutLink: number; unsearched: number }>;
}

/** Diário das buscas: guarda a resposta de cada uma, inclusive a vazia, para não gastar cota. */
export interface SearchJournal {
  record(
    provider: LinkProvider,
    songId: string,
    candidates: LinkCandidates,
    at: Date,
  ): Promise<void>;
  searchesSince(provider: LinkProvider, since: Date): Promise<number>;
}

/** O serviço pediu para esperar: a cota do dia acabou ou o limite de ritmo foi atingido. */
export class SearchPaused extends Error {
  constructor(
    readonly reason: 'quota' | 'rate',
    readonly seconds = 0,
  ) {
    super(reason);
    this.name = 'SearchPaused';
  }
}

export interface VideoInfo {
  readonly seconds: number;
  /** Público e reproduzível no Brasil. */
  readonly available: boolean;
}

/** As APIs oficiais dos dois serviços. Falha com `SearchPaused` quando pedem para esperar. */
export interface LinkSearch {
  available(provider: LinkProvider): boolean;
  youtube(credit: Credit): Promise<YoutubeCandidate[]>;
  spotify(credit: Credit): Promise<SpotifyCandidate[]>;
  videoInfo(videoId: string): Promise<VideoInfo>;
}

/** Grava o link só se o campo ainda estiver vazio. `false`: alguém já o tinha preenchido. */
export interface SongLinkFiller {
  fill(actorId: string, songId: string, provider: LinkProvider, url: string): Promise<boolean>;
}

export interface LinkFillRequest {
  readonly id: string;
  readonly requestedBy: string;
  readonly requestedAt: Date;
  state: 'open' | 'completed';
  filled: Record<LinkProvider, number>;
  failed: number;
  pausedUntil: Record<LinkProvider, Date | null>;
  completedAt: Date | null;
}

export interface LinkFillRequests {
  open(): Promise<LinkFillRequest | null>;
  latest(): Promise<LinkFillRequest | null>;
  create(request: LinkFillRequest): Promise<void>;
  save(request: LinkFillRequest): Promise<void>;
}
