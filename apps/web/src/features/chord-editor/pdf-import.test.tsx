import { MOCK_IDS } from '@missa/api-client/mock';
import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, describe, expect, it } from 'vitest';
import { renderApp } from '../../test/render-app';
import { buildPasswordProtectedPdf, buildTextPdf } from '../../test/text-pdf';
import { ChordEditorScreen } from './editor-screen';
import { NewVersionScreen } from './new-version-screen';

// Node não tem Web Worker: com o módulo do worker carregado, o pdf.js lê na mesma thread.
beforeAll(async () => {
  await import('pdfjs-dist/legacy/build/pdf.worker.mjs');
});

const pdfFile = (bytes: Uint8Array<ArrayBuffer>, name = 'canto.pdf') =>
  new File([bytes], name, { type: 'application/pdf' });

/** Cifra fictícia no formato comum dos PDFs: acordes na linha de cima da letra. */
const CHORD_SHEET = buildTextPdf([
  'Tom: A',
  '',
  '[Refrão]',
  'A              E',
  'Luz que brilha no caminho',
]);

const editor = () => screen.findByLabelText('Cifra em ChordPro') as Promise<HTMLTextAreaElement>;
const pdfInput = () => screen.getByLabelText('Importar de PDF');

describe('PDF import in the chord editor', () => {
  it('fills the editor with the converted chord sheet and its key', async () => {
    const user = userEvent.setup();
    await renderApp(<ChordEditorScreen />);
    await editor();

    await user.upload(pdfInput(), pdfFile(CHORD_SHEET));

    expect(
      await screen.findByText(/Cifra importada de "canto.pdf". Confira acordes e letra/),
    ).toBeTruthy();
    expect((await editor()).value).toBe(
      '{start_of_chorus: Refrão}\n[A]Luz que brilha [E]no caminho\n{end_of_chorus}',
    );
    expect((screen.getByLabelText('Tom original') as HTMLSelectElement).value).toBe('A');
    expect(screen.getByRole('group', { name: 'A, Luz que brilha, E, no caminho' })).toBeTruthy();
  });

  it('warns when the PDF has text but no recognizable chords', async () => {
    const user = userEvent.setup();
    await renderApp(<ChordEditorScreen />);
    await editor();

    await user.upload(pdfInput(), pdfFile(buildTextPdf(['Luz do dia', 'Paz na terra'])));

    expect(await screen.findByText(/Nenhum acorde reconhecido em "canto.pdf"/)).toBeTruthy();
    expect((await editor()).value).toBe('Luz do dia\nPaz na terra');
  });

  it('explains why a protected PDF was not imported and keeps the text', async () => {
    const user = userEvent.setup();
    await renderApp(<ChordEditorScreen />);
    fireEvent.change(await editor(), { target: { value: '[G]Rascunho' } });

    await user.upload(pdfInput(), pdfFile(buildPasswordProtectedPdf(), 'senha.pdf'));

    expect((await screen.findByRole('alert')).textContent).toBe(
      '"senha.pdf" está protegido por senha. Remova a proteção e tente de novo.',
    );
    expect((await editor()).value).toBe('[G]Rascunho');
  });

  it('brings back the previous version text and key when the import is undone', async () => {
    const user = userEvent.setup();
    await renderApp(<NewVersionScreen songId={MOCK_IDS.songs.morningLight} />);
    const before = (await editor()).value;
    const keyBefore = (screen.getByLabelText('Tom original') as HTMLSelectElement).value;
    await user.upload(pdfInput(), pdfFile(CHORD_SHEET));
    await screen.findByText(/Cifra importada/);

    await user.click(screen.getByRole('button', { name: 'Desfazer importação' }));

    expect((await editor()).value).toBe(before);
    expect((screen.getByLabelText('Tom original') as HTMLSelectElement).value).toBe(keyBefore);
    expect(screen.queryByText(/Cifra importada/)).toBeNull();
  });

  it('lets the song be sent again when the import is undone after sending', async () => {
    const user = userEvent.setup();
    await renderApp(<ChordEditorScreen />);
    await user.type(screen.getByLabelText('Título'), 'Canção Nova');
    await user.type(screen.getByLabelText('Artista ou autor'), 'Autor fictício');
    await user.click(screen.getByRole('checkbox', { name: /Declaro que tenho autorização/ }));
    await user.upload(pdfInput(), pdfFile(CHORD_SHEET));
    await screen.findByText(/Cifra importada/);
    await user.click(screen.getByRole('button', { name: 'Enviar para moderação' }));
    await screen.findByText(/Envio registrado/);

    await user.click(screen.getByRole('button', { name: 'Desfazer importação' }));

    expect(screen.getByRole('button', { name: 'Enviar para moderação' })).toHaveProperty(
      'disabled',
      false,
    );
    expect(screen.queryByText(/Envio registrado/)).toBeNull();
  });

  it('stops offering the undo once the imported text is edited', async () => {
    const user = userEvent.setup();
    await renderApp(<ChordEditorScreen />);
    await user.upload(pdfInput(), pdfFile(CHORD_SHEET));
    await screen.findByText(/Cifra importada/);

    fireEvent.change(await editor(), { target: { value: '[A]Texto revisado' } });

    expect(screen.queryByRole('button', { name: 'Desfazer importação' })).toBeNull();
  });
});
