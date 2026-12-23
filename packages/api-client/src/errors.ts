export type ApiErrorKind =
  | 'network'
  | 'unauthorized'
  | 'forbidden'
  | 'not_found'
  | 'conflict'
  | 'validation'
  | 'rate_limited'
  | 'server';

/** Erro padronizado da API; espelha o futuro Problem Details do backend. */
export class ApiError extends Error {
  readonly kind: ApiErrorKind;

  constructor(
    kind: ApiErrorKind,
    message: string = kind,
    readonly supportId?: string,
  ) {
    super(message);
    this.name = 'ApiError';
    this.kind = kind;
  }
}

export const isApiError = (error: unknown): error is ApiError => error instanceof ApiError;
