import { PdfReadError } from '@missa/app-core';
import type { TextRun } from '@missa/chords';
import { toTextRuns } from './pdf-text-runs';

/**
 * Build legado do pdf.js: funciona também em navegadores anteriores (Safari antes do
 * 18.2, comum em tablets mais antigos). Carregado só quando a pessoa importa um arquivo.
 */
async function loadPdfjs() {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc ||= new URL(
    'pdfjs-dist/legacy/build/pdf.worker.min.mjs',
    import.meta.url,
  ).toString();
  return pdfjs;
}

type Pdfjs = Awaited<ReturnType<typeof loadPdfjs>>;

function toReadError(pdfjs: Pdfjs, caught: unknown): PdfReadError {
  const reason = caught instanceof pdfjs.PasswordException ? 'protected' : 'unreadable';
  return new PdfReadError(reason, { cause: caught });
}

/**
 * Lê no navegador o texto posicionado de todas as páginas do PDF. O arquivo não sai do
 * aparelho. Falha ao abrir o arquivo vira `PdfReadError`.
 */
export async function readPdfText(file: Blob): Promise<TextRun[]> {
  const pdfjs = await loadPdfjs();
  const task = pdfjs.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    verbosity: pdfjs.VerbosityLevel.ERRORS,
  });
  try {
    const document = await task.promise.catch((caught: unknown) => {
      throw toReadError(pdfjs, caught);
    });
    const runs: TextRun[] = [];
    for (let number = 1; number <= document.numPages; number++) {
      const page = await document.getPage(number);
      const { items } = await page.getTextContent();
      runs.push(...toTextRuns(number, items, page.getViewport({ scale: 1 })));
    }
    return runs;
  } finally {
    await task.destroy();
  }
}
