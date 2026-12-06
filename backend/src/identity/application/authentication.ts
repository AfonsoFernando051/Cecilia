import type { AccessTokens, ActiveSession, SessionRepository } from './ports';

/** A conta de um token de acesso desta API, enquanto a sessão dele continua ativa. */
export class Authentication {
  constructor(
    private readonly tokens: AccessTokens,
    private readonly sessions: SessionRepository,
  ) {}

  async authenticate(accessToken: string): Promise<ActiveSession | null> {
    const claims = await this.tokens.verify(accessToken);
    return claims ? this.sessions.findActive(claims) : null;
  }
}
