import { createHash } from 'node:crypto';
import type { ContentDigest } from '../application/ports';

export class NodeContentDigest implements ContentDigest {
  sha256Hex(content: string): string {
    return createHash('sha256').update(content, 'utf8').digest('hex');
  }
}
