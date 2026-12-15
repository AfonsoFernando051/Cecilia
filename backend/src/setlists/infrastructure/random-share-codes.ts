import { createHash, randomBytes } from 'node:crypto';
import type { ShareCodes } from '../application/ports';

/** 192 bits aleatórios, como os convites: o código não se adivinha (ADR-040). */
const CODE_BYTES = 24;

export class RandomShareCodes implements ShareCodes {
  create(): string {
    return randomBytes(CODE_BYTES).toString('base64url');
  }

  hash(code: string): string {
    return createHash('sha256').update(code).digest('hex');
  }
}
