import type { TextRun } from '@missa/chords';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PdfReadError } from './pdf-read-error';
import { sheetFileKind, useChordSheetImport, type SheetFile } from './use-chord-sheet-import';

const file: SheetFile = { name: 'canto.pdf', size: 20_000 };

/** Linha de texto em fonte monoespaçada de 10 pt (6 pt por caractere). */
function line(text: string, index: number): TextRun {
  return { text, page: 1, x: 72, y: 72 + index * 12, width: text.length * 6, fontSize: 10 };
}

const sheet =
  (...lines: string[]) =>
  async () =>
    lines.map(line);

describe('useChordSheetImport', () => {
  it('converts the PDF text into ChordPro, with the key in the selector format', async () => {
    const { result } = renderHook(() => useChordSheetImport());

    const imported = await act(() =>
      result.current.importPdf(file, sheet('Tom: A#', 'A#      F', 'Luz do dia')),
    );

    expect(imported).toEqual({
      chordPro: '[A#]Luz do [F]dia',
      originalKey: 'Bb',
      title: null,
      artist: null,
    });
    expect(result.current.state).toEqual({
      status: 'imported',
      warning: false,
      message: 'Cifra importada de "canto.pdf". Confira acordes e letra na prévia antes de enviar.',
    });
  });

  it('leaves the key out when the sheet does not tell it', async () => {
    const { result } = renderHook(() => useChordSheetImport());

    const imported = await act(() => result.current.importPdf(file, sheet('G', 'Luz')));

    expect(imported?.originalKey).toBeNull();
  });

  it('warns when no chord is recognized', async () => {
    const { result } = renderHook(() => useChordSheetImport());

    const imported = await act(() => result.current.importPdf(file, sheet('Luz do dia')));

    expect(imported?.chordPro).toBe('Luz do dia');
    expect(result.current.state).toMatchObject({
      status: 'imported',
      warning: true,
      message: expect.stringMatching(/^Nenhum acorde reconhecido em "canto.pdf"/),
    });
  });

  it('shows that the file is being read', async () => {
    let finish: (runs: TextRun[]) => void = () => undefined;
    const reading = new Promise<TextRun[]>((resolve) => (finish = resolve));
    const { result } = renderHook(() => useChordSheetImport());

    let imported: Promise<unknown> = Promise.resolve();
    act(() => {
      imported = result.current.importPdf(file, () => reading);
    });

    expect(result.current.state).toEqual({ status: 'reading' });
    await act(async () => {
      finish([line('G', 0)]);
      await imported;
    });
    expect(result.current.state.status).toBe('imported');
  });

  it('refuses a file over 5 MB without reading it', async () => {
    const read = vi.fn(sheet('G'));
    const { result } = renderHook(() => useChordSheetImport());

    const imported = await act(() =>
      result.current.importPdf({ name: 'grande.pdf', size: 5 * 1024 * 1024 + 1 }, read),
    );

    expect(imported).toBeNull();
    expect(read).not.toHaveBeenCalled();
    expect(result.current.state).toEqual({
      status: 'failed',
      message: 'O arquivo passa de 5 MB. Escolha um PDF menor.',
    });
  });

  it('explains that a PDF without text cannot be read', async () => {
    const { result } = renderHook(() => useChordSheetImport());

    const imported = await act(() => result.current.importPdf(file, sheet('   ')));

    expect(imported).toBeNull();
    expect(result.current.state).toEqual({
      status: 'failed',
      message:
        '"canto.pdf" não tem texto selecionável. PDFs digitalizados, feitos de imagens, não podem ser lidos.',
    });
  });

  it.each([
    ['unreadable', 'Não foi possível ler "canto.pdf" como PDF.'],
    ['protected', '"canto.pdf" está protegido por senha. Remova a proteção e tente de novo.'],
  ] as const)('explains a %s PDF', async (reason, message) => {
    const { result } = renderHook(() => useChordSheetImport());

    const imported = await act(() =>
      result.current.importPdf(file, () => Promise.reject(new PdfReadError(reason))),
    );

    expect(imported).toBeNull();
    expect(result.current.state).toEqual({ status: 'failed', message });
  });

  it('reports an unexpected failure while reading', async () => {
    const { result } = renderHook(() => useChordSheetImport());

    await act(() => result.current.importPdf(file, () => Promise.reject(new Error('falha'))));

    expect(result.current.state).toEqual({
      status: 'failed',
      message: 'Não foi possível importar "canto.pdf". Tente de novo.',
    });
  });

  it('goes back to the initial state when dismissed', async () => {
    const { result } = renderHook(() => useChordSheetImport());
    await act(() => result.current.importPdf(file, sheet('G')));

    act(() => result.current.dismiss());

    expect(result.current.state).toEqual({ status: 'idle' });
  });
});

describe('importing a text file (RF49)', () => {
  const songFile: SheetFile = { name: 'canto.cho', size: 900 };
  const text = (content: string) => async () => new TextEncoder().encode(content);
  const importing = async (content: string) => {
    const hook = renderHook(() => useChordSheetImport());
    const imported = await act(() => hook.result.current.importText(songFile, text(content)));
    return { imported, state: hook.result.current.state };
  };

  it('fills title, artist and key from a ChordPro file', async () => {
    const { imported, state } = await importing(
      '{title: Canto}\n{artist: Autor Um}\n{key: A#}\n[A#]Luz',
    );

    expect(imported).toEqual({
      chordPro: '[A#]Luz',
      originalKey: 'Bb',
      title: 'Canto',
      artist: 'Autor Um',
    });
    expect(state).toMatchObject({ status: 'imported', warning: false });
  });

  it('says that only the first song entered, and which capo it asks for', async () => {
    const { state } = await importing('{t: Um}\n{capo: 2}\n[G]Luz\n{ns}\n{t: Dois}\n[A]Paz');

    expect(state).toMatchObject({
      status: 'imported',
      warning: true,
      message: expect.stringMatching(/tem 2 músicas; entrou só a primeira\. .*casa 2/),
    });
  });

  it.each([
    ['PK\u0000\u0003', '"canto.cho" não é um arquivo de texto.'],
    ['{title: Canto}\n', '"canto.cho" não tem letra nem acordes.'],
  ])('explains why %j was not imported', async (content, message) => {
    const { imported, state } = await importing(content);

    expect(imported).toBeNull();
    expect(state).toEqual({ status: 'failed', message });
  });

  it('refuses a file over 1 MB without reading it, and a type it does not know', async () => {
    const read = vi.fn(text('[G]Luz'));
    const { result } = renderHook(() => useChordSheetImport());

    await act(() => result.current.importText({ name: 'a.txt', size: 1024 * 1024 + 1 }, read));
    expect(read).not.toHaveBeenCalled();
    expect(result.current.state).toMatchObject({ message: expect.stringMatching(/1 MB/) });

    act(() => result.current.refuse('foto.png'));
    expect(result.current.state).toMatchObject({
      status: 'failed',
      message: expect.stringMatching(/^"foto\.png" não é de um tipo aceito/),
    });
  });

  it.each([
    ['canto.pdf', 'pdf'],
    ['Canto.CHO', 'text'],
    ['canto.v2.chordpro', 'text'],
    ['canto.txt', 'text'],
    ['canto.docx', null],
    ['canto', null],
  ])('tells the kind of %s by its extension', (name, kind) => {
    expect(sheetFileKind(name)).toBe(kind);
  });
});
