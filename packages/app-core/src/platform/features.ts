'use client';

import { useApiMode } from './services';

/** Áreas além de identidade, ministérios e eventos, que todo modo atende. */
export interface Features {
  /** Biblioteca, cifras e envio de músicas. */
  readonly catalog: boolean;
  /** Repertório do evento e modo músico. */
  readonly setlists: boolean;
  /** Calendário e dia litúrgico. */
  readonly liturgy: boolean;
  readonly downloads: boolean;
  readonly plans: boolean;
  readonly moderation: boolean;
}

/**
 * O que a fonte de dados atual atende. No modo real as áreas são ligadas uma a uma
 * (ADR-013); até lá somem da navegação e das telas, sem dados fictícios. Catálogo,
 * repertórios e moderação já vêm da API; faltam calendário, downloads e planos.
 */
export function useFeatures(): Features {
  const demo = useApiMode() === 'demo';
  return {
    catalog: true,
    setlists: true,
    liturgy: demo,
    downloads: demo,
    plans: demo,
    moderation: true,
  };
}
