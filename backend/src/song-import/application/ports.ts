import type { CatalogSong, User, Viewer } from '@missa/domain';

/** O que o canal escreveu sobre o vídeo, em texto simples. */
export interface VideoDescription {
  readonly title: string;
  readonly channelTitle: string;
  readonly description: string;
}

/** Os textos dos vídeos públicos, pela API oficial do YouTube. */
export interface VideoDescriptions {
  available(provider: 'youtube'): boolean;
  /** `null`: o vídeo é privado ou não existe. */
  describe(videoId: string): Promise<VideoDescription | null>;
}

/** O que este módulo precisa do catálogo. */
export interface ImportCatalog<Submission> {
  /** Até o fim da transação, uma importação por vez. */
  lock(): Promise<void>;
  /** As publicadas e as que esperam a moderação, com um título parecido. */
  withTitleLike(title: string): Promise<CatalogSong[]>;
  submit(viewer: Viewer, song: Submission): Promise<{ songId: string; versionId: string }>;
}

/** Aprova a versão em nome de quem importou, com registro na auditoria. */
export interface ImportApproval {
  approve(actor: User, versionId: string): Promise<void>;
}
