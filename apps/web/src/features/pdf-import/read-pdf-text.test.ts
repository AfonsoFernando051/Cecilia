import { PdfReadError } from '@missa/app-core';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildPasswordProtectedPdf, buildTextPdf } from '../../test/text-pdf';
import { readPdfText } from './read-pdf-text';

const asFile = (bytes: Uint8Array<ArrayBuffer>) => new Blob([bytes], { type: 'application/pdf' });

// Node não tem Web Worker: com o módulo do worker carregado, o pdf.js o executa na
// mesma thread. O resto do caminho é o mesmo do navegador.
beforeAll(async () => {
  await import('pdfjs-dist/legacy/build/pdf.worker.mjs');
});

describe('readPdfText', () => {
  it('returns each text run of a real PDF with its position from the top of the page', async () => {
    const pdf = buildTextPdf(['G              D', 'Luz que brilha no caminho']);

    const runs = await readPdfText(asFile(pdf));

    const visible = runs.filter((run) => run.text.trim() !== '');
    expect(visible).toEqual([
      { text: 'G', page: 1, x: 72, y: 72, width: 6, fontSize: 10 },
      { text: 'D', page: 1, x: 162, y: 72, width: 6, fontSize: 10 },
      { text: 'Luz que brilha no caminho', page: 1, x: 72, y: 84, width: 150, fontSize: 10 },
    ]);
  });

  it('rejects a file that is not a PDF as unreadable', async () => {
    const notPdf = new Blob(['Luz do dia'], { type: 'application/pdf' });

    const reading = readPdfText(notPdf);

    await expect(reading).rejects.toBeInstanceOf(PdfReadError);
    await expect(reading).rejects.toHaveProperty('reason', 'unreadable');
  });

  it('rejects a password-protected PDF', async () => {
    const reading = readPdfText(asFile(buildPasswordProtectedPdf()));

    await expect(reading).rejects.toBeInstanceOf(PdfReadError);
    await expect(reading).rejects.toHaveProperty('reason', 'protected');
  });
});
