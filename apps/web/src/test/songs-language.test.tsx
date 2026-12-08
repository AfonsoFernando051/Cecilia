import { MOCK_IDS } from '@missa/api-client/mock';
import { pseudoMessages, ptBR, textsOutsideTheCatalog } from '@missa/i18n';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { LibraryScreen } from '../features/catalog/library-screen';
import { SongScreen } from '../features/catalog/song-screen';
import { ChordEditorScreen } from '../features/chord-editor/editor-screen';
import { NewVersionScreen } from '../features/chord-editor/new-version-screen';
import { renderApp, type AppRender } from './render-app';
import { screenTexts } from './screen-texts';
import { songData } from './song-data';

const messages = pseudoMessages(ptBR);
const { songs, users } = MOCK_IDS;

async function expectEverythingFromTheCatalog({ mock }: AppRender, ready: () => unknown) {
  await waitFor(ready);
  const data = await songData(mock);
  expect(textsOutsideTheCatalog(screenTexts(), data)).toEqual([]);
}

const shown = (selector: string) => () => expect(document.querySelector(selector)).not.toBeNull();

describe('song screens in another language', () => {
  it('library', async () => {
    const app = await renderApp(<LibraryScreen />, { messages });

    await expectEverythingFromTheCatalog(app, shown('ul li a'));
  });

  it('library without songs', async () => {
    const app = await renderApp(<LibraryScreen />, {
      messages,
      setup: async (mock) => mock.controls.set({ emptyCatalog: true }),
    });

    await expectEverythingFromTheCatalog(app, () => screen.getByText(/Nenhuma música/));
  });

  it('a song, with a report being written', async () => {
    const user = userEvent.setup();
    const app = await renderApp(<SongScreen songId={songs.morningLight} />, {
      messages,
      userId: users.bruno,
    });
    await user.click(await screen.findByRole('button', { name: /Denunciar música/ }));
    fireEvent.submit(document.querySelector('form') as HTMLFormElement);

    await expectEverythingFromTheCatalog(app, shown('.field-error'));
  });

  it('a new sheet, sent with everything missing', async () => {
    const app = await renderApp(<ChordEditorScreen />, { messages });
    await waitFor(shown('form'));
    fireEvent.submit(document.querySelector('form') as HTMLFormElement);

    await expectEverythingFromTheCatalog(app, shown('.field-error'));
  });

  it('a new sheet with a chord left open', async () => {
    const app = await renderApp(<ChordEditorScreen />, { messages });
    await waitFor(shown('textarea'));
    fireEvent.change(document.querySelector('textarea') as HTMLTextAreaElement, {
      target: { value: '[C aberto' },
    });

    await expectEverythingFromTheCatalog(app, shown('ul li'));
  });

  it('a PDF too large to import', async () => {
    const app = await renderApp(<ChordEditorScreen />, { messages });
    await waitFor(shown('input[type=file]'));
    const file = new File(['x'], 'cifra.pdf', { type: 'application/pdf' });
    Object.defineProperty(file, 'size', { value: 6 * 1024 * 1024 });
    fireEvent.change(document.querySelector('input[type=file]') as HTMLInputElement, {
      target: { files: [file] },
    });

    await expectEverythingFromTheCatalog(app, shown('[role=alert]'));
  });

  it.each([
    ['of a song someone else sent', users.bruno],
    ['of a song of mine', users.ana],
  ])('a new version %s', async (_case, userId) => {
    const app = await renderApp(<NewVersionScreen songId={songs.morningLight} />, {
      messages,
      userId,
    });

    await expectEverythingFromTheCatalog(app, shown('h1'));
  });
});
