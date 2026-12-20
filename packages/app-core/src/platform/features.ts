'use client';

import { useApiMode, useOpenOfflineStore } from './services';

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
 * repertórios, moderação, calendário calculado e o plano da conta (ADR-046) já vêm da API. Os
 * downloads valem onde a plataforma guarda as cópias no aparelho (ADR-016).
 */
export function useFeatures(): Features {
  const demo = useApiMode() === 'demo';
  const keepsCopies = useOpenOfflineStore() !== undefined;
  return {
    catalog: true,
    setlists: true,
    liturgy: true,
    downloads: demo || keepsCopies,
    plans: true,
    moderation: true,
  };
}
