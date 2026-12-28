import { PdfReadError } from '@missa/app-core';
import { readPdfRuns, type PdfEngine, type TextRun } from '@missa/chords';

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

/**
 * Lê no navegador o texto posicionado de todas as páginas do PDF. O arquivo não sai do
 * aparelho. Falha ao abrir o arquivo vira `PdfReadError`.
 */
export async function readPdfText(file: Blob): Promise<TextRun[]> {
  const pdfjs = await loadPdfjs();
  // Os tipos do pdf.js são mais amplos que a porta (`getDocument` aceita várias formas) e o
  // TypeScript não os casa; os testes desta leitura usam a biblioteca de verdade.
  const result = await readPdfRuns(
    pdfjs as unknown as PdfEngine,
    new Uint8Array(await file.arrayBuffer()),
  );
  if ('failure' in result) throw new PdfReadError(result.failure);
  return result.runs;
}
