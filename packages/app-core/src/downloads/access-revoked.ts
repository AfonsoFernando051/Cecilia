import { isApiError } from '@missa/api-client';

/**
 * O servidor negou o repertório a quem já o tinha baixado: só o 403 prova que a pessoa saiu
 * do ministério. Qualquer outra falha, como rede, 5xx, sessão vencida ou 404 (que também
 * responde uma rota fora do ar), não prova revogação e nunca apaga uma cópia (ADR-004, BR12).
 */
export const isAccessRevoked = (error: unknown): boolean =>
  isApiError(error) && error.kind === 'forbidden';
