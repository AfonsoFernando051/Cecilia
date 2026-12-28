'use client';

import { useMessages } from '../platform/services';
import type { Messages } from '@missa/i18n';
import {
  convertChordSheet,
  decodeText,
  formatKey,
  layoutTextRuns,
  readChordProFile,
  type ChordSheetConversion,
  type TextRun,
} from '@missa/chords';
import { useState } from 'react';
import { PdfReadError } from './pdf-read-error';

/** Limite do arquivo: uma cifra tem poucas páginas, e a leitura acontece no aparelho. */
const MAX_PDF_BYTES = 5 * 1024 * 1024;
/** Texto puro é pequeno: mais que isto é um cancioneiro inteiro ou outro arquivo. */
const MAX_TEXT_BYTES = 1024 * 1024;

export interface SheetFile {
  readonly name: string;
  readonly size: number;
}

export type SheetFileKind = 'pdf' | 'text';

/** As extensões que o seletor da web oferece; o ChordPro nunca teve uma só. */
export const TEXT_SHEET_EXTENSIONS = ['cho', 'crd', 'chopro', 'chordpro', 'pro', 'txt'] as const;

/** Pela extensão, porque os sistemas não conhecem o tipo de um arquivo ChordPro. */
export function sheetFileKind(name: string): SheetFileKind | null {
  const extension = /\.([^.]+)$/.exec(name.trim())?.[1]?.toLowerCase();
  if (extension === 'pdf') return 'pdf';
  return TEXT_SHEET_EXTENSIONS.some((known) => known === extension) ? 'text' : null;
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
 * Importa a cifra de um PDF com texto, em que os acordes ficam na linha de cima da letra, ou de
 * um arquivo ChordPro ou de texto. O resultado só preenche o editor: a pessoa confere a prévia e
 * o envio continua passando pela declaração de autorização e pela moderação (RF07, RF08, RF49).
 */
export function useChordSheetImport() {
  const t = useMessages();
  const [state, setState] = useState<ChordSheetImportState>({ status: 'idle' });

  const fail = (message: string) => {
    setState({ status: 'failed', message });
    return null;
  };

  /** Lê o arquivo mostrando o andamento; `null` se a leitura falhar, já com o motivo na tela. */
  const reading = async <Content>(
    file: SheetFile,
    limit: { readonly bytes: number; readonly message: string },
    read: () => Promise<Content>,
  ): Promise<Content | null> => {
    if (file.size > limit.bytes) return fail(limit.message);
    setState({ status: 'reading' });
    try {
      return await read();
    } catch (caught) {
      return fail(describeReadFailure(caught, file.name, t));
    }
  };

  const finish = (
    file: SheetFile,
    { chordPro, key, title, artist, chordCount }: ChordSheetConversion,
    notes: readonly string[] = [],
  ): ImportedChordSheet => {
    const noChords = chordCount === 0;
    const message = noChords
      ? t.sheetImport.noChords(file.name)
      : t.sheetImport.imported(file.name);
    setState({
      status: 'imported',
      warning: noChords || notes.length > 0,
      message: [message, ...notes].join(' '),
    });
    return { chordPro, originalKey: key ? formatKey(key) : null, title, artist };
  };

  /** Devolve a cifra para o editor, ou `null` se a importação falhou. */
  const importPdf = async (
    file: SheetFile,
    readText: () => Promise<readonly TextRun[]>,
  ): Promise<ImportedChordSheet | null> => {
    const limit = { bytes: MAX_PDF_BYTES, message: t.sheetImport.tooLarge };
    const runs = await reading(file, limit, readText);
    if (!runs) return null;
    const text = layoutTextRuns(runs);
    if (text.trim() === '') return fail(t.sheetImport.noText(file.name));
    return finish(file, convertChordSheet(text));
  };

  /** O mesmo para um arquivo ChordPro ou de texto. */
  const importText = async (
    file: SheetFile,
    readBytes: () => Promise<Uint8Array>,
  ): Promise<ImportedChordSheet | null> => {
    const limit = { bytes: MAX_TEXT_BYTES, message: t.sheetImport.textTooLarge };
    const bytes = await reading(file, limit, readBytes);
    if (!bytes) return null;
    const text = decodeText(bytes);
    if (text === null) return fail(t.sheetImport.notText(file.name));
    const sheet = readChordProFile(text);
    if (sheet.chordPro === '') return fail(t.sheetImport.emptyText(file.name));
    return finish(file, sheet, [
      ...(sheet.songCount > 1 ? [t.sheetImport.firstOfMany(sheet.songCount)] : []),
      ...(sheet.capo ? [t.sheetImport.capo(sheet.capo)] : []),
    ]);
  };

  /** O arquivo escolhido não é PDF nem texto. */
  const refuse = (name: string) => {
    fail(t.sheetImport.unsupported(name));
  };

  const dismiss = () => setState({ status: 'idle' });

  return { state, importPdf, importText, refuse, dismiss };
}
