import { isApiError } from '@missa/api-client';

/**
 * O servidor negou o repertório a quem já o tinha baixado: saiu do ministério (403) ou o
 * evento não existe mais para a conta (404). Qualquer outra falha, como rede, 5xx ou sessão
 * vencida, não prova revogação e nunca apaga uma cópia (ADR-004, BR12).
 */
export const isAccessRevoked = (error: unknown): boolean =>
  isApiError(error) && (error.kind === 'forbidden' || error.kind === 'not_found');
