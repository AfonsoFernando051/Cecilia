import { readPdfRuns, type PdfEngine, type PdfReadResult } from '@missa/chords';

/**
 * Lê o PDF recebido em base64, a forma que atravessa para a WebView. Responde sempre com um
 * valor: um erro lançado ali não chegaria a quem pediu.
 */
export async function readBase64Pdf(engine: PdfEngine, base64: string): Promise<PdfReadResult> {
  try {
    const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
    return await readPdfRuns(engine, bytes);
  } catch {
    return { failure: 'unreadable' };
  }
}
