import type { Payloads } from '@missa/sync';

/** Tamanho em UTF-8 sem `TextEncoder`, ausente em alguns motores JavaScript. */
export const payloadBytes = (payloads: Payloads): number =>
  Object.values(payloads).reduce(
    (total, content) => total + encodeURIComponent(content).replace(/%[0-9A-F]{2}/g, '_').length,
    0,
  );
