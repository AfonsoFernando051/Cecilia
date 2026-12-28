'use dom';

import type { PdfEngine, PdfReadResult } from '@missa/chords';
import type { DOMProps } from 'expo/dom';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import * as pdfjsWorker from 'pdfjs-dist/legacy/build/pdf.worker.mjs';
import { useEffect } from 'react';
import { readBase64Pdf } from './read-base64-pdf';

// Sem arquivo de worker separado no pacote do app: o pdf.js o executa na própria página.
Object.assign(globalThis, { pdfjsWorker });

interface PdfTextReaderProps {
  readonly base64: string;
  readonly onResult: (result: PdfReadResult) => Promise<void>;
  readonly dom?: DOMProps;
}

/**
 * Leitor de PDF numa WebView (componente DOM do Expo, ADR-008): o pdf.js precisa de um
 * navegador. Não mostra nada, e o arquivo não sai do aparelho.
 */
export default function PdfTextReader({ base64, onResult }: PdfTextReaderProps) {
  useEffect(() => {
    // Os tipos do pdf.js são mais amplos que a porta (`getDocument` aceita várias formas) e
    // o TypeScript não os casa; o que é usado está declarado em `PdfEngine`.
    void readBase64Pdf(pdfjs as unknown as PdfEngine, base64).then(onResult);
    // Um leitor por arquivo: `onResult` muda de identidade ao atravessar a ponte.
  }, [base64]);
  return null;
}
