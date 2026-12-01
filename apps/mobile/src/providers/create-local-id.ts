let sequence = 0;

/**
 * Identificador único neste aparelho. O Hermes não oferece `crypto.randomUUID`;
 * com a API real (E2) trocar por UUID criptográfico.
 */
export function createLocalId(): string {
  sequence += 1;
  const random = Math.random().toString(36).slice(2, 10);
  return `${Date.now().toString(36)}-${sequence.toString(36)}-${random}`;
}
