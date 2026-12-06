import type { IncomingMessage } from 'node:http';
import { ForbiddenException, Inject, Injectable } from '@nestjs/common';
import { API_CONFIG } from '../config';
import type { ApplicationConfig } from '../config';
import { ACCESS_TOKEN_SECONDS } from './access-tokens';
import { hashSecret } from './secrets';
import { SESSION_IDLE_DAYS } from './session-store';

export const ACCESS_COOKIE = 'mm_access';
export const REFRESH_COOKIE = 'mm_refresh';
const CSRF_COOKIE = 'mm_csrf';
export const CSRF_HEADER = 'x-csrf-token';

const REFRESH_SECONDS = SESSION_IDLE_DAYS * 24 * 60 * 60;

/** Cada cookie só viaja para onde é usado. */
const PATHS = {
  [ACCESS_COOKIE]: '/api/v1',
  [REFRESH_COOKIE]: '/api/v1/auth/cookie',
  [CSRF_COOKIE]: '/',
} as const;

type CookieName = keyof typeof PATHS;

interface CookieOptions {
  readonly path: string;
  readonly httpOnly: boolean;
  readonly secure: boolean;
  readonly sameSite: 'strict';
  readonly maxAge?: number;
}

/** O que usamos da resposta do Express. */
export interface CookieResponse {
  cookie(name: string, value: string, options: CookieOptions): unknown;
  clearCookie(name: string, options: CookieOptions): unknown;
}

export function readCookie(request: IncomingMessage, name: string): string | undefined {
  const pair = (request.headers.cookie ?? '')
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`));
  // Os valores emitidos aqui são base64url ou JWT: não precisam de decodificação.
  return pair?.slice(name.length + 1) || undefined;
}

export interface CookieSecrets {
  readonly accessToken: string;
  readonly refreshToken: string;
  readonly csrfToken: string;
}

/** Cookies da sessão da web e as defesas contra requisições forjadas (ADR-009). */
@Injectable()
export class SessionCookies {
  constructor(@Inject(API_CONFIG) private readonly config: ApplicationConfig) {}

  write(response: CookieResponse, secrets: CookieSecrets): void {
    const set = (name: CookieName, value: string, seconds: number) =>
      response.cookie(name, value, { ...this.options(name), maxAge: seconds * 1000 });
    set(ACCESS_COOKIE, secrets.accessToken, ACCESS_TOKEN_SECONDS);
    set(REFRESH_COOKIE, secrets.refreshToken, REFRESH_SECONDS);
    set(CSRF_COOKIE, secrets.csrfToken, REFRESH_SECONDS);
  }

  clear(response: CookieResponse): void {
    for (const name of Object.keys(PATHS) as CookieName[]) {
      response.clearCookie(name, this.options(name));
    }
  }

  /** Navegadores enviam `Origin` em toda escrita; sem ele ou de outro site, recusa. */
  requireAllowedOrigin(request: IncomingMessage): void {
    const { origin } = request.headers;
    if (!origin || !this.config.webOrigins.includes(origin)) {
      throw new ForbiddenException('origin_not_allowed');
    }
  }

  /** O cabeçalho precisa trazer o token anti-CSRF desta sessão. Devolve o token. */
  requireCsrf(request: IncomingMessage, csrfHash: string | null): string {
    const token = request.headers[CSRF_HEADER];
    if (typeof token !== 'string' || !csrfHash || hashSecret(token) !== csrfHash) {
      throw new ForbiddenException('csrf_invalid');
    }
    return token;
  }

  private options(name: CookieName): CookieOptions {
    return {
      path: PATHS[name],
      httpOnly: name !== CSRF_COOKIE,
      secure: this.config.secureCookies,
      sameSite: 'strict',
    };
  }
}
