import { createHash, randomBytes } from 'node:crypto';

const SECRET_BYTES = 32;

/** Segredo opaco de 256 bits para renovação, CSRF e redefinição de senha. */
export const newSecret = (): string => randomBytes(SECRET_BYTES).toString('base64url');

/** Com essa entropia, um hash rápido basta para não guardar o segredo. */
export const hashSecret = (secret: string): string =>
  createHash('sha256').update(secret).digest('hex');
