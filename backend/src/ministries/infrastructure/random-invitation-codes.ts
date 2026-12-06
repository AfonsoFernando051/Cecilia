import { createHash, randomBytes } from 'node:crypto';
import type { InvitationCodes } from '../application/ports';

const CODE_BYTES = 24;

export class RandomInvitationCodes implements InvitationCodes {
  create(): string {
    return randomBytes(CODE_BYTES).toString('base64url');
  }

  hash(code: string): string {
    return createHash('sha256').update(code).digest('hex');
  }
}
