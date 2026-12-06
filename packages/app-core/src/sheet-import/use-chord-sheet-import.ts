'use client';

import { convertChordSheet, formatKey, layoutTextRuns, type TextRun } from '@missa/chords';
import { useState } from 'react';
import { PdfReadError, type PdfReadFailure } from './pdf-read-error';

/** Limite do arquivo: uma cifra tem poucas páginas, e a leitura acontece no aparelho. */
const MAX_PDF_BYTES = 5 * 1024 * 1024;

export interface PdfFile {
  readonly name: string;
  readonly size: number;
}

/** O que entra no editor: a cifra e, se o PDF indicar, o tom original. */
export interface ImportedChordSheet {
  readonly chordPro: string;
  readonly originalKey: string | null;
}

export type ChordSheetImportState =
  | { readonly status: 'idle' }
  | { readonly status: 'reading' }
  | { readonly status: 'imported'; readonly message: string; readonly warning: boolean }
  | { readonly status: 'failed'; readonly message: string };

const READ_FAILURES: Readonly<Record<PdfReadFailure, (name: string) => string>> = {
  unreadable: (name) => `Não foi possível ler "${name}" como PDF.`,
  protected: (name) => `"${name}" está protegido por senha. Remova a proteção e tente de novo.`,
};

function describeReadFailure(caught: unknown, name: string): string {
  if (caught instanceof PdfReadError) return READ_FAILURES[caught.reason](name);
  return `Não foi possível importar "${name}". Tente de novo.`;
}

/**
 * Importa a cifra de um PDF com texto, em que os acordes ficam na linha de cima da letra.
 * O resultado só preenche o editor: a pessoa confere a prévia e o envio continua
 * passando pela declaração de autorização e pela moderação (RF07, RF08).
 */
export function useChordSheetImport() {
  const [state, setState] = useState<ChordSheetImportState>({ status: 'idle' });

  const fail = (message: string) => {
    setState({ status: 'failed', message });
    return null;
  };

  /** Devolve a cifra para o editor, ou `null` se a importação falhou. */
  const importPdf = async (
    file: PdfFile,
    readText: () => Promise<readonly TextRun[]>,
  ): Promise<ImportedChordSheet | null> => {
    if (file.size > MAX_PDF_BYTES) return fail('O arquivo passa de 5 MB. Escolha um PDF menor.');

    setState({ status: 'reading' });
    let runs: readonly TextRun[];
    try {
      runs = await readText();
    } catch (caught) {
      return fail(describeReadFailure(caught, file.name));
    }

    const text = layoutTextRuns(runs);
    if (text.trim() === '') {
      return fail(
        `"${file.name}" não tem texto selecionável. PDFs digitalizados, feitos de imagens, não podem ser lidos.`,
      );
    }

    const { chordPro, key, chordCount } = convertChordSheet(text);
    const warning = chordCount === 0;
    setState({
      status: 'imported',
      warning,
      message: warning
        ? `Nenhum acorde reconhecido em "${file.name}": o texto entrou como letra. Confira antes de enviar.`
        : `Cifra importada de "${file.name}". Confira acordes e letra na prévia antes de enviar.`,
    });
    return { chordPro, originalKey: key ? formatKey(key) : null };
  };

  const dismiss = () => setState({ status: 'idle' });

  return { state, importPdf, dismiss };
}
