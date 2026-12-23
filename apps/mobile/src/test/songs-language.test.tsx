import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import { pseudoMessages, ptBR, textsOutsideTheCatalog } from '@missa/i18n';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { ChordEditorScreen } from '../features/chord-editor/editor-screen';
import { NewVersionScreen } from '../features/chord-editor/new-version-screen';
import { LibraryScreen } from '../features/songs/library-screen';
import { SongScreen } from '../features/songs/song-screen';
import { renderApp } from './render-app';
import { screenTexts } from './screen-texts';
import { songData } from './song-data';

const messages = pseudoMessages(ptBR);
const { songs, users } = MOCK_IDS;

async function expectEverythingFromTheCatalog(
  { mock }: { mock: MockApiClient },
  ready: () => unknown,
) {
  await waitFor(ready);
  const data = await songData(mock);
  expect(textsOutsideTheCatalog(screenTexts(screen.toJSON()), data)).toEqual([]);
}

const press = async (name: RegExp) => fireEvent.press(await screen.findByRole('button', { name }));

describe('song screens in another language', () => {
  it('library', async () => {
    const app = await renderApp(<LibraryScreen />, { messages });

    await expectEverythingFromTheCatalog(app, () => screen.getByTestId('library-selection-mass'));
  });

  it('library results, with the search, the filters and the pages', async () => {
    const app = await renderApp(<LibraryScreen />, { messages });
    await press(/Ver todas as 17 músicas/);
    await fireEvent.press(await screen.findByRole('togglebutton', { name: /^⟦Missa⟧$/ }));
    await fireEvent.changeText(screen.getByLabelText(/Buscar por título ou artista/), 'exemplo');

    await expectEverythingFromTheCatalog(app, () => screen.getByText(/Busca: exemplo/));
  });

  it('library without songs', async () => {
    const app = await renderApp(<LibraryScreen />, {
      messages,
      setup: async (mock) => mock.controls.set({ emptyCatalog: true }),
    });

    await expectEverythingFromTheCatalog(app, () => screen.getByText(/Nenhuma música/));
  });

  it('a song, with a report being written', async () => {
    const app = await renderApp(<SongScreen songId={songs.morningLight} />, {
      messages,
      userId: users.bruno,
    });
    await press(/Denunciar música/);
    await press(/Enviar denúncia/);

    await expectEverythingFromTheCatalog(app, () => screen.getByText(/Informe o motivo/));
  });

  it('the list of keys', async () => {
    const app = await renderApp(<SongScreen songId={songs.morningLight} />, { messages });
    await press(/Escolher outro tom/);

    await expectEverythingFromTheCatalog(app, () => screen.getByTestId('option-sheet'));
  });

  it('a new sheet, sent with everything missing', async () => {
    const app = await renderApp(<ChordEditorScreen />, { messages });
    await press(/Enviar para moderação/);

    await expectEverythingFromTheCatalog(app, () => screen.getByText(/Informe o título/));
  });

  it('a new sheet with a chord left open', async () => {
    const app = await renderApp(<ChordEditorScreen />, { messages });
    await fireEvent.changeText(await screen.findByLabelText(/Cifra em ChordPro/), '[C aberto');

    await expectEverythingFromTheCatalog(app, () => screen.getByText(/Linha 1/));
  });

  it.each([
    ['of a song someone else sent', users.bruno],
    ['of a song of mine', users.ana],
  ])('a new version %s', async (_case, userId) => {
    const app = await renderApp(<NewVersionScreen songId={songs.morningLight} />, {
      messages,
      userId,
    });

    await expectEverythingFromTheCatalog(app, () => screen.getByText(/A versão publicada/));
  });
});
