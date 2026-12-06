/** Por que um caso de uso recusou o pedido. A API traduz cada tipo para um status HTTP. */
export type FailureKind =
  | 'invalid'
  | 'unauthenticated'
  | 'forbidden'
  | 'not-found'
  | 'conflict'
  | 'precondition-failed'
  | 'precondition-required'
  | 'too-many-attempts'
  | 'unavailable';

/**
 * Recusa esperada de um caso de uso, sem depender de HTTP nem de framework (ADR-018).
 * `code` é o código estável que os clientes leem, como `stale-event`.
 */
export class ApplicationError extends Error {
  constructor(
    readonly kind: FailureKind,
    readonly code?: string,
  ) {
    super(code ?? kind);
    this.name = 'ApplicationError';
  }
}

/** Limite de tentativas atingido; diz em quantos segundos a pessoa pode tentar de novo. */
export class TooManyAttempts extends ApplicationError {
  constructor(readonly retryAfterSeconds: number) {
    super('too-many-attempts', 'too_many_attempts');
    this.name = 'TooManyAttempts';
  }
}

/** O valor encontrado; sem ele, a recusa "não encontrado", que também esconde o que não se pode ver. */
export function requireFound<Value>(value: Value | null | undefined): Value {
  if (value === null || value === undefined) throw new ApplicationError('not-found');
  return value;
}
