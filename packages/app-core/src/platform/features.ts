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
 * (ADR-013); até lá somem da navegação e das telas, sem dados fictícios.
 */
export function useFeatures(): Features {
  const connected = useApiMode() === 'demo';
  return {
    catalog: connected,
    setlists: connected,
    liturgy: connected,
    downloads: connected,
    plans: connected,
    moderation: connected,
  };
}
