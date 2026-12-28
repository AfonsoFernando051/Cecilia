import type { PdfReadResult } from '@missa/chords';
import { act, fireEvent, screen } from '@testing-library/react-native';
import * as DocumentPicker from 'expo-document-picker';
import { renderApp } from '../../test/render-app';
import { ChordEditorScreen } from '../chord-editor/editor-screen';

jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));

const mockFile = {
  base64: jest.fn(async () => 'JVBERg=='),
  bytes: jest.fn(async () => new TextEncoder().encode('{title: Canto}\n{key: D}\n[D]Luz')),
  delete: jest.fn(),
  size: 1_000,
};
jest.mock('expo-file-system', () => ({
  File: class {
    size = mockFile.size;
    base64 = () => mockFile.base64();
    bytes = () => mockFile.bytes();
    delete = () => mockFile.delete();
  },
}));

/** O leitor roda numa WebView; aqui ele só devolve o resultado combinado, ou nada. */
let mockResult: PdfReadResult | null = null;
let mockAnswer: (result: PdfReadResult) => void = () => undefined;
let mockReaderRenders = 0;
jest.mock('./pdf-text-reader', () => {
  const { useEffect } = jest.requireActual('react');
  return {
    __esModule: true,
    default: ({ onResult }: { onResult: (result: unknown) => void }) => {
      mockAnswer = onResult;
      mockReaderRenders += 1;
      useEffect(() => {
        if (mockResult) onResult(mockResult);
      }, []);
      return null;
    },
  };
});

const run = (text: string, y: number) => ({ text, page: 1, x: 72, y, width: 80, fontSize: 10 });
const SHEET: PdfReadResult = { runs: [run('G', 72), run('Luz que brilha', 84)] };

const pick = jest.mocked(DocumentPicker.getDocumentAsync);
const chosen = (size = 1_000, name = 'hino.pdf') =>
  pick.mockResolvedValue({
    canceled: false,
    assets: [{ uri: `file:///cache/${name}`, name, size, lastModified: 0 }],
  });

const editorText = () => screen.getByLabelText('Cifra em ChordPro').props.value as string;
const importSheet = () => fireEvent.press(screen.getByRole('button', { name: 'Importar arquivo' }));

beforeEach(async () => {
  jest.clearAllMocks();
  mockResult = SHEET;
  mockReaderRenders = 0;
  chosen();
  await renderApp(<ChordEditorScreen />);
});

afterEach(() => jest.useRealTimers());

describe('sheet import in the app', () => {
  it('fills the editor with the sheet read on the device', async () => {
    await importSheet();

    expect(await screen.findByText(/Cifra importada de "hino.pdf"/)).toBeTruthy();
    expect(editorText()).toBe('[G]Luz que brilha');
    expect(pick).toHaveBeenCalledWith({ type: '*/*', copyToCacheDirectory: true });
  });

  it('reads a ChordPro file, without the PDF reader (RF49)', async () => {
    chosen(1_000, 'canto.cho');

    await importSheet();

    expect(await screen.findByText(/Cifra importada de "canto.cho"/)).toBeTruthy();
    expect(editorText()).toBe('[D]Luz');
    expect(screen.getByLabelText('Título').props.value).toBe('Canto');
    expect(mockReaderRenders).toBe(0);
    expect(mockFile.delete).toHaveBeenCalledTimes(1);
  });

  it('refuses a file of another type, and removes its copy', async () => {
    chosen(1_000, 'foto.png');

    await importSheet();

    expect(await screen.findByText(/"foto.png" não é de um tipo aceito/)).toBeTruthy();
    expect(mockFile.delete).toHaveBeenCalledTimes(1);
  });

  it('removes the copy of the file kept in the cache', async () => {
    await importSheet();

    await screen.findByText(/Cifra importada/);
    expect(mockFile.delete).toHaveBeenCalledTimes(1);
  });

  it('can be undone while nothing was edited', async () => {
    await fireEvent.changeText(screen.getByLabelText('Cifra em ChordPro'), '[D]Antes');
    await importSheet();

    await fireEvent.press(await screen.findByRole('button', { name: 'Desfazer importação' }));

    expect(editorText()).toBe('[D]Antes');
    expect(screen.queryByText(/Cifra importada/)).toBeNull();
  });

  it('is no longer offered to be undone after an edit', async () => {
    await importSheet();
    await screen.findByRole('button', { name: 'Desfazer importação' });

    await fireEvent.changeText(screen.getByLabelText('Cifra em ChordPro'), '[D]Depois');

    expect(screen.queryByRole('button', { name: 'Desfazer importação' })).toBeNull();
  });

  it('brings back what was typed while the file was being read', async () => {
    mockResult = null;
    await importSheet();
    await fireEvent.changeText(screen.getByLabelText('Cifra em ChordPro'), '[C]Digitada');

    await act(async () => mockAnswer(SHEET));
    await fireEvent.press(await screen.findByRole('button', { name: 'Desfazer importação' }));

    expect(editorText()).toBe('[C]Digitada');
  });

  it('does not send the file to the reader again while the person types', async () => {
    mockResult = null;
    await importSheet();

    await fireEvent.changeText(screen.getByLabelText('Cifra em ChordPro'), '[C]Digitada');

    expect(mockReaderRenders).toBe(1);
    await act(async () => mockAnswer(SHEET));
  });

  it('warns, as an alert, when no chord was recognised', async () => {
    mockResult = { runs: [run('Só letra', 72)] };

    await importSheet();

    expect(await screen.findByRole('alert')).toHaveTextContent(/Nenhum acorde reconhecido/);
  });

  it('does nothing when the choice is cancelled', async () => {
    pick.mockResolvedValue({ canceled: true, assets: null });

    await importSheet();

    expect(editorText()).toBe('');
    expect(mockFile.base64).not.toHaveBeenCalled();
    expect(mockFile.delete).not.toHaveBeenCalled();
  });

  it('explains a protected file and still removes the copy', async () => {
    mockResult = { failure: 'protected' };

    await importSheet();

    expect(await screen.findByText(/protegido por senha/)).toBeTruthy();
    expect(mockFile.delete).toHaveBeenCalled();
  });

  it('refuses a file over 5 MB without reading it', async () => {
    chosen(6 * 1024 * 1024);

    await importSheet();

    expect(await screen.findByText(/passa de 5 MB/)).toBeTruthy();
    expect(mockFile.base64).not.toHaveBeenCalled();
  });

  it('gives up when the reader does not answer', async () => {
    // O React agenda o trabalho por setImmediate: se ele for falso, o que ficar pendente
    // nunca roda e o teste seguinte trava.
    jest.useFakeTimers({ doNotFake: ['setImmediate'] });
    mockResult = null;

    await importSheet();
    await act(async () => {
      await jest.advanceTimersByTimeAsync(30_000);
    });

    expect(screen.getByText(/Não foi possível importar "hino.pdf"/)).toBeTruthy();
  });

  it('says when the device files cannot be opened', async () => {
    pick.mockRejectedValue(new Error('sem seletor'));

    await importSheet();

    expect(await screen.findByText(/Não foi possível abrir os arquivos/)).toBeTruthy();
  });
});
