import type { User } from '@missa/domain';
import { ApiError } from '../errors';

/** A resposta é entrada externa: confere o formato antes de confiar nos tipos. */
const unexpected = () => new ApiError('server', 'unexpected_response');

function record(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || !value) throw unexpected();
  return value as Record<string, unknown>;
}

function text(value: unknown): string {
  if (typeof value !== 'string' || !value) throw unexpected();
  return value;
}

export function parseUser(value: unknown): User {
  const { id, displayName, email, isModerator } = record(value);
  if (typeof isModerator !== 'boolean') throw unexpected();
  return { id: text(id), displayName: text(displayName), email: text(email), isModerator };
}

export const parseUserEnvelope = (value: unknown): User => parseUser(record(value).user);

export function parseTokens(value: unknown) {
  const { accessToken, refreshToken } = record(value);
  return { accessToken: text(accessToken), refreshToken: text(refreshToken) };
}
