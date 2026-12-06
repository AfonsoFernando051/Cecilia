import { createHash, randomBytes } from 'node:crypto';
import type { Secrets } from '../application/ports';

const SECRET_BYTES = 32;

export class NodeSecrets implements Secrets {
  create(): string {
    return randomBytes(SECRET_BYTES).toString('base64url');
  }

  hash(secret: string): string {
    return createHash('sha256').update(secret).digest('hex');
  }
}
