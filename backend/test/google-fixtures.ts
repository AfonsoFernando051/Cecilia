import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import type { webcrypto } from 'node:crypto';
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Harness } from './harness';

export const GOOGLE_CLIENT_ID = 'cliente-web.apps.googleusercontent.com';

export const googleEmail = () => `google-${randomUUID()}@example.test`;

export interface IdTokenOptions {
  /** Sobrescreve o `sub`; `null` emite o token sem ele. */
  readonly subject?: string | null;
  readonly issuer?: string;
  readonly audience?: string;
  readonly expiration?: string;
  readonly key?: webcrypto.CryptoKey;
}

/** Faz o papel do Google: publica a chave pública e assina tokens de identidade. */
export async function startGoogle() {
  const pair = await generateKeyPair('RS256');
  const jwk = { ...(await exportJWK(pair.publicKey)), kid: 'chave-de-teste', alg: 'RS256' };
  const server = createServer((_request, response) => {
    response.setHeader('content-type', 'application/json');
    response.end(JSON.stringify({ keys: [jwk] }));
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;

  return {
    settings: { clientId: GOOGLE_CLIENT_ID, jwksUrl: `http://127.0.0.1:${port}/certs` },
    /** `claims` com valor `undefined` ficam fora do token. */
    idToken(claims: Record<string, unknown> = {}, options: IdTokenOptions = {}) {
      const token = new SignJWT({
        email: googleEmail(),
        email_verified: true,
        name: 'Pessoa Google',
        ...claims,
      })
        .setProtectedHeader({ alg: 'RS256', kid: 'chave-de-teste' })
        .setIssuer(options.issuer ?? 'https://accounts.google.com')
        .setAudience(options.audience ?? GOOGLE_CLIENT_ID)
        .setIssuedAt()
        .setExpirationTime(options.expiration ?? '5m');
      if (options.subject !== null) token.setSubject(options.subject ?? randomUUID());
      return token.sign(options.key ?? pair.privateKey);
    },
    stop: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

export const enterWithGoogle = (harness: Harness, body: Record<string, unknown>) =>
  harness.request('/auth/token/google', undefined, { method: 'POST', body });
