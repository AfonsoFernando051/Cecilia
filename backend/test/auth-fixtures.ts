import type { User } from '@missa/domain';
import { randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import type { Harness } from './harness';

export interface TokenSession {
  readonly user: User;
  readonly accessToken: string;
  readonly refreshToken: string;
  readonly expiresIn: number;
}

export const postJson = (
  harness: Harness,
  path: string,
  body: Record<string, unknown>,
  headers?: Record<string, string>,
) => harness.request(path, undefined, { method: 'POST', body, ...(headers ? { headers } : {}) });

export const newCredentials = () => ({
  displayName: 'Pessoa nova',
  email: `pessoa-${randomUUID()}@example.test`,
  password: `senha-${randomUUID()}`,
});

/** Cadastra pela própria API uma conta nova, com sessão por token. */
export async function signUp(harness: Harness) {
  const credentials = newCredentials();
  const response = await postJson(harness, '/auth/token/signup', credentials);
  expect(response.status).toBe(201);
  return { ...credentials, session: (await response.json()) as TokenSession };
}
