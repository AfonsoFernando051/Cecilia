import type { PdfOpenFailure } from '@missa/chords';

export type PdfReadFailure = PdfOpenFailure;

/** Falha conhecida ao ler o arquivo, lançada pelo leitor de PDF de cada plataforma. */
export class PdfReadError extends Error {
  constructor(
    readonly reason: PdfReadFailure,
    options?: ErrorOptions,
  ) {
    super(`PDF ${reason}`, options);
    this.name = 'PdfReadError';
  }
}
