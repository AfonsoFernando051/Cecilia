const FNV_OFFSET = 0x811c9dc5;
const FNV_PRIME = 0x01000193;

/**
 * Hash FNV-1a de 32 bits. Suficiente para a demonstração verificar integridade
 * do download simulado; o adaptador real usará SHA-256.
 */
export function mockHash(content: string): string {
  let hash = FNV_OFFSET;
  for (let index = 0; index < content.length; index += 1) {
    hash ^= content.charCodeAt(index);
    hash = Math.imul(hash, FNV_PRIME) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}
