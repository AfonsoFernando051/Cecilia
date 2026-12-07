import type { TextRun } from './layout-text-runs';
import { toTextRuns, type PdfPageGeometry } from './pdf-text-runs';

export type PdfOpenFailure = 'unreadable' | 'protected';

export type PdfReadResult = { readonly runs: TextRun[] } | { readonly failure: PdfOpenFailure };

interface PdfPage {
  getTextContent(): Promise<{ items: readonly object[] }>;
  getViewport(options: { scale: number }): PdfPageGeometry;
}

interface PdfDocument {
  readonly numPages: number;
  getPage(number: number): Promise<PdfPage>;
}

/**
 * O que a leitura usa do pdf.js. A biblioteca é carregada por cada plataforma (navegador na
 * web, WebView no app), que a entrega aqui: este pacote não depende dela.
 */
export interface PdfEngine {
  readonly PasswordException: abstract new (...args: never[]) => Error;
  readonly VerbosityLevel: { readonly ERRORS: number };
  getDocument(source: { data: Uint8Array; verbosity: number }): {
    readonly promise: Promise<PdfDocument>;
    destroy(): Promise<void>;
  };
}

/** Texto posicionado de todas as páginas, ou por que o arquivo não abriu. */
export async function readPdfRuns(engine: PdfEngine, data: Uint8Array): Promise<PdfReadResult> {
  const task = engine.getDocument({ data, verbosity: engine.VerbosityLevel.ERRORS });
  try {
    let document: PdfDocument;
    try {
      document = await task.promise;
    } catch (caught) {
      return { failure: caught instanceof engine.PasswordException ? 'protected' : 'unreadable' };
    }
    const runs: TextRun[] = [];
    for (let number = 1; number <= document.numPages; number++) {
      const page = await document.getPage(number);
      const { items } = await page.getTextContent();
      runs.push(...toTextRuns(number, items, page.getViewport({ scale: 1 })));
    }
    return { runs };
  } finally {
    await task.destroy();
  }
}
