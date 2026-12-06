/** O instante atual; injetado para que as regras sejam testáveis sem o relógio real. */
export interface Clock {
  now(): Date;
}

/** A data de referência das autorizações (AAAA-MM-DD, em UTC). */
export const utcDateOf = (instant: Date): string => instant.toISOString().slice(0, 10);
