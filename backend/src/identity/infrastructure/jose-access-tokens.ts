import type { webcrypto } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { errors, importJWK, jwtVerify, SignJWT } from 'jose';
import type { JWK } from 'jose';
import { z } from 'zod';
import { API_CONFIG } from '../../config';
import type { ApplicationConfig } from '../../config';
import type { AccessTokens, SessionClaims } from '../application/ports';
import { ACCESS_TOKEN_SECONDS } from '../application/session-policy';

const ALGORITHM = 'ES256';

const claimsSchema = z.object({ sub: z.uuid(), sid: z.uuid() });

type Key = webcrypto.CryptoKey | Uint8Array;

/** JWT ES256 assinado com a chave da API (ADR-009). */
@Injectable()
export class JoseAccessTokens implements AccessTokens {
  private readonly signingKey: Promise<Key>;
  private readonly verificationKey: Promise<Key>;

  constructor(@Inject(API_CONFIG) private readonly config: ApplicationConfig) {
    const privateKey = config.signingKey as JWK; // formato conferido em `readEnvironment`
    // Só os componentes públicos conferem assinaturas.
    const { kty, crv, x, y } = privateKey;
    this.signingKey = importJWK(privateKey, ALGORITHM);
    this.verificationKey = importJWK({ kty, crv, x, y }, ALGORITHM);
  }

  async issue({ userId, sessionId }: SessionClaims): Promise<string> {
    return new SignJWT({ sid: sessionId })
      .setProtectedHeader({ alg: ALGORITHM })
      .setIssuer(this.config.authIssuer)
      .setAudience(this.config.authAudience)
      .setSubject(userId)
      .setIssuedAt()
      .setExpirationTime(`${ACCESS_TOKEN_SECONDS}s`)
      .sign(await this.signingKey);
  }

  async verify(token: string): Promise<SessionClaims | null> {
    const key = await this.verificationKey;
    try {
      const { payload } = await jwtVerify(token, key, {
        issuer: this.config.authIssuer,
        audience: this.config.authAudience,
        algorithms: [ALGORITHM],
        requiredClaims: ['sub', 'sid', 'exp'],
      });
      const claims = claimsSchema.safeParse(payload);
      return claims.success ? { userId: claims.data.sub, sessionId: claims.data.sid } : null;
    } catch (error) {
      if (error instanceof errors.JOSEError) return null;
      throw error;
    }
  }
}
