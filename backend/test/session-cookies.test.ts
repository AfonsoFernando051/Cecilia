import { describe, expect, it } from 'vitest';
import type { ApplicationConfig } from '../src/config';
import { SessionCookies } from '../src/identity/api/session-cookies';
import { NodeSecrets } from '../src/identity/infrastructure/node-secrets';

/** Opções passadas ao Express quando a web é servida com ou sem HTTPS. */
function writtenWith(secureCookies: boolean) {
  const written: { name: string; secure: unknown }[] = [];
  const cookies = new SessionCookies({ secureCookies } as ApplicationConfig, new NodeSecrets());
  const response = {
    cookie: (name: string, _value: string, options: { secure: boolean }) =>
      written.push({ name, secure: options.secure }),
    clearCookie: (name: string, options: { secure: boolean }) =>
      written.push({ name, secure: options.secure }),
  };
  cookies.write(response, { accessToken: 'a', refreshToken: 'r', csrfToken: 'c' });
  cookies.clear(response);
  return written;
}

describe('SessionCookies', () => {
  it.each([true, false])('marks every cookie with Secure = %s as configured', (secure) => {
    const written = writtenWith(secure);

    expect(written).toHaveLength(6);
    expect(written.filter((cookie) => cookie.secure !== secure)).toEqual([]);
  });
});
