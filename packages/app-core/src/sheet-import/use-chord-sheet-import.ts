'use client';

import { useMessages } from '../platform/services';
import type { Messages } from '@missa/i18n';
import { convertChordSheet, formatKey, layoutTextRuns, type TextRun } from '@missa/chords';
import { useState } from 'react';
import { PdfReadError } from './pdf-read-error';

/** Limite do arquivo: uma cifra tem poucas páginas, e a leitura acontece no aparelho. */
const MAX_PDF_BYTES = 5 * 1024 * 1024;

export interface PdfFile {
  readonly name: string;
  readonly size: number;
}

/** O que entra no editor: a cifra e, se o PDF indicar, o tom, o título e o autor. */
export interface ImportedChordSheet {
  readonly chordPro: string;
  readonly originalKey: string | null;
  readonly title: string | null;
  readonly artist: string | null;
}

export type ChordSheetImportState =
  | { readonly status: 'idle' }
  | { readonly status: 'reading' }
  | { readonly status: 'imported'; readonly message: string; readonly warning: boolean }
  | { readonly status: 'failed'; readonly message: string };

function describeReadFailure(caught: unknown, name: string, t: Messages): string {
  if (caught instanceof PdfReadError) return t.sheetImport[caught.reason](name);
  return t.sheetImport.failed(name);
}

/**
 * Importa a cifra de um PDF com texto, em que os acordes ficam na linha de cima da letra.
 * O resultado só preenche o editor: a pessoa confere a prévia e o envio continua
 * passando pela declaração de autorização e pela moderação (RF07, RF08).
 */
export function useChordSheetImport() {
  const t = useMessages();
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
    if (file.size > MAX_PDF_BYTES) return fail(t.sheetImport.tooLarge);

    setState({ status: 'reading' });
    let runs: readonly TextRun[];
    try {
      runs = await readText();
    } catch (caught) {
      return fail(describeReadFailure(caught, file.name, t));
    }

    const text = layoutTextRuns(runs);
    if (text.trim() === '') {
      return fail(t.sheetImport.noText(file.name));
    }

    const { chordPro, key, title, artist, chordCount } = convertChordSheet(text);
    const warning = chordCount === 0;
    setState({
      status: 'imported',
      warning,
      message: warning ? t.sheetImport.noChords(file.name) : t.sheetImport.imported(file.name),
    });
    return { chordPro, originalKey: key ? formatKey(key) : null, title, artist };
  };

  const dismiss = () => setState({ status: 'idle' });

  return { state, importPdf, dismiss };
}
