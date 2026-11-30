export interface DisplayKeyInput {
  readonly eventKey: string;
  readonly personalKey: string | null;
}

export interface DisplayKey {
  readonly key: string;
  readonly source: 'event' | 'personal';
}

/** Tom exibido na leitura individual: preferência pessoal tem precedência (BR07, RF19). */
export function resolveDisplayKey({ eventKey, personalKey }: DisplayKeyInput): DisplayKey {
  if (personalKey === null || personalKey === eventKey) return { key: eventKey, source: 'event' };
  return { key: personalKey, source: 'personal' };
}
