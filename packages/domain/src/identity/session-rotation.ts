/** Estado do segredo de renovação apresentado e da sessão a que pertence. */
export interface RefreshState {
  /** Quando o segredo foi trocado por outro; `null` se ainda não foi. */
  readonly usedAt: Date | null;
  readonly sessionExpiresAt: Date;
  readonly sessionRevokedAt: Date | null;
}

/**
 * - `rotate`: emitir um segredo novo.
 * - `superseded`: outra requisição acabou de trocar este segredo; nada é emitido.
 * - `reused`: segredo antigo usado de novo, sinal de cópia; encerrar a sessão.
 * - `ended`: sessão revogada ou vencida.
 */
export type RefreshDecision = 'rotate' | 'superseded' | 'reused' | 'ended';

/** Folga para renovações simultâneas, como duas abas abertas (ADR-009). */
export const REFRESH_REUSE_GRACE_MS = 10_000;

export function decideRefresh(state: RefreshState, now: Date): RefreshDecision {
  if (state.sessionRevokedAt || state.sessionExpiresAt <= now) return 'ended';
  if (!state.usedAt) return 'rotate';
  const sinceUse = now.getTime() - state.usedAt.getTime();
  return sinceUse <= REFRESH_REUSE_GRACE_MS ? 'superseded' : 'reused';
}
