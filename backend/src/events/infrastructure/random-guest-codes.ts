import { createHash, randomBytes } from 'node:crypto';
import type { GuestCodes } from '../application/ports';

/** 192 bits aleatórios, como os outros convites: o código não se adivinha (ADR-055). */
const CODE_BYTES = 24;

export class RandomGuestCodes implements GuestCodes {
  create(): string {
    return randomBytes(CODE_BYTES).toString('base64url');
  }

  hash(code: string): string {
    return createHash('sha256').update(code).digest('hex');
  }
}
