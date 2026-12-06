/** Por que o provedor de identidade do aparelho não entregou uma credencial. */
export type IdentityProviderProblem = 'play_services' | 'no_account' | 'failed';

/** Falha no aparelho, antes de chegar à API. Quem implementa a porta a traduz para isto. */
export class IdentityProviderError extends Error {
  constructor(readonly problem: IdentityProviderProblem) {
    super(problem);
    this.name = 'IdentityProviderError';
  }
}
