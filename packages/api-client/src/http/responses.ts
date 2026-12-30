import { checkMelody, isArrangement, type MelodyRange, type User } from '@missa/domain';
import { ApiError } from '../errors';
import type { AccountDeletion, SignInMethods } from '../ports';

/** A resposta é entrada externa: confere o formato antes de confiar nos tipos. */
const unexpected = () => new ApiError('server', 'unexpected_response');

export function optionalCapo(item: Record<string, unknown>): { capo?: number } {
  if (item.capo === undefined) return {};
  return { capo: parseArrangement({ key: item.eventKey, capo: item.capo }).capo };
}

/** As notas extremas da melodia; ausentes quando ninguém informou e em servidores anteriores. */
export function optionalMelody(item: Record<string, unknown>): { melody?: MelodyRange } {
  if (item.melody === undefined || item.melody === null) return {};
  const melody = record(item.melody);
  const checked = checkMelody(integer(melody.lowest), integer(melody.highest));
  if (!checked.ok || !checked.value) throw unexpected();
  return { melody: checked.value };
}

export function parseArrangement(value: unknown) {
  const data = record(value);
  const arrangement = { key: text(data.key), capo: integer(data.capo) };
  if (!isArrangement(arrangement)) throw unexpected();
  return arrangement;
}

export function record(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || !value) throw unexpected();
  return value as Record<string, unknown>;
}

export function text(value: unknown): string {
  if (typeof value !== 'string' || !value) throw unexpected();
  return value;
}

export function integer(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value)) throw unexpected();
  return value;
}

export function oneOf<Option extends string>(options: readonly Option[], value: unknown): Option {
  const found = options.find((option) => option === value);
  if (found === undefined) throw unexpected();
  return found;
}

export function flag(value: unknown): boolean {
  if (typeof value !== 'boolean') throw unexpected();
  return value;
}

export const nullable =
  <Item>(parse: (item: unknown) => Item) =>
  (value: unknown): Item | null =>
    value === null ? null : parse(value);

/** Campo que respostas e cópias anteriores a ele não trazem: ausente vale `null`. */
export const optional =
  <Item>(parse: (item: unknown) => Item) =>
  (value: unknown): Item | null =>
    value === undefined ? null : nullable(parse)(value);

export const dictionaryOf =
  <Item>(parse: (item: unknown) => Item) =>
  (value: unknown): Record<string, Item> =>
    Object.fromEntries(Object.entries(record(value)).map(([key, item]) => [key, parse(item)]));

export const listOf =
  <Item>(parse: (item: unknown) => Item) =>
  (value: unknown): Item[] => {
    if (!Array.isArray(value)) throw unexpected();
    return value.map(parse);
  };

export function parseUser(value: unknown): User {
  const { id, displayName, email, isModerator, isAdmin } = record(value);
  return {
    id: text(id),
    displayName: text(displayName),
    email: text(email),
    isModerator: flag(isModerator),
    isAdmin: flag(isAdmin),
  };
}

export const parseUserEnvelope = (value: unknown): User => parseUser(record(value).user);

export function parseTokens(value: unknown) {
  const { accessToken, refreshToken } = record(value);
  return { accessToken: text(accessToken), refreshToken: text(refreshToken) };
}

export const parseAccountDeletion = (value: unknown): AccountDeletion => ({
  purgeAfter: text(record(value).purgeAfter),
});

export function parseSignInMethods(value: unknown): SignInMethods {
  const { password, google } = record(value);
  return { password: flag(password), google: flag(google) };
}

/** Um corpo que não veio em bytes não é o arquivo pedido. */
export function file(value: unknown): ArrayBuffer {
  if (!(value instanceof ArrayBuffer)) throw new ApiError('server');
  return value;
}
