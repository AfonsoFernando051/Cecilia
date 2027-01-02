import { MOCK_IDS } from '@missa/api-client/mock';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/render-app';
import { SongImportScreen } from './song-import-screen';

const asModerator = { userId: MOCK_IDS.users.carla };
const SHEET = 'Canção Colada\nAutor Exemplo\nTom: G\n\nG\nLuz que brilha';

async function paste(user: ReturnType<typeof userEvent.setup>, text: string) {
  await user.click(await screen.findByLabelText('Colar cifra'));
  await user.paste(text);
  await user.click(screen.getByRole('button', { name: 'Adicionar cifra colada' }));
}

describe('SongImportScreen', () => {
  it('is closed to who neither moderates nor administers', async () => {
    await renderApp(<SongImportScreen />);
    expect(await screen.findByText('Área restrita')).toBeTruthy();
    expect(screen.queryByLabelText('Colar cifra')).toBeNull();
  });

  it('publishes a pasted sheet after the declaration', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<SongImportScreen />, asModerator);
    await paste(user, SHEET);

    const song = await screen.findByRole('article', { name: 'Canção Colada' });
    expect(within(song).getByRole('region', { name: 'Prévia: Canção Colada' })).toBeTruthy();
    expect((screen.getByLabelText('Colar cifra') as HTMLTextAreaElement).value).toBe('');

    await user.click(screen.getByRole('button', { name: 'Publicar 1 música' }));
    expect(await screen.findByText('Confirme a autorização para enviar.')).toBeTruthy();

    await user.click(screen.getByLabelText(/Declaro que tenho autorização/));
    await user.click(screen.getByRole('button', { name: 'Publicar 1 música' }));

    expect(await within(song).findByText('Publicada')).toBeTruthy();
    expect(within(song).getByRole('link', { name: 'Abrir a música' })).toBeTruthy();
    const found = await mock.client.songs.search({
      query: 'Canção Colada',
      page: 1,
      pageSize: 5,
    });
    expect(found.total).toBe(1);
  });

  it('reads a video and lists the links that gave no song', async () => {
    const user = userEvent.setup();
    await renderApp(<SongImportScreen />, asModerator);
    await user.type(
      await screen.findByLabelText('Links de vídeos do YouTube'),
      'https://youtu.be/abcDEF12_-3{enter}https://example.com/a',
    );
    await user.click(screen.getByRole('button', { name: 'Ler vídeos' }));

    expect(await screen.findByRole('article', { name: 'Canção do Vídeo Fictício' })).toBeTruthy();
    const failed = await screen.findByRole('list', { name: 'Links que não entraram no lote' });
    expect(within(failed).getByText(/não é o link de um vídeo do YouTube/)).toBeTruthy();
    expect(screen.getByText(/O tom G .*dos acordes/)).toBeTruthy();
  });

  it('warns of the same title and offers no sending for an empty batch', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<SongImportScreen />, asModerator);
    expect(await screen.findByText(/O lote está vazio/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Publicar/ })).toBeNull();

    const known = (await mock.client.songs.search({ query: '', page: 1, pageSize: 1 })).items[0];
    await paste(user, `${known?.title}\nOutro Autor\nTom: G\n\nG\nLuz`);
    const list = await screen.findByRole('list', { name: 'Músicas com o mesmo título' });
    expect(within(list).getByRole('link', { name: new RegExp(known?.title ?? '-') })).toBeTruthy();
  });

  it('says that a pasted text has nothing to import and keeps it', async () => {
    const user = userEvent.setup();
    await renderApp(<SongImportScreen />, asModerator);
    await user.selectOptions(await screen.findByLabelText('De onde veio o texto'), 'video');
    await paste(user, 'sem cifra');

    expect(await screen.findByText('Cole uma cifra com letra e acordes.')).toBeTruthy();
    expect((screen.getByLabelText('Colar cifra') as HTMLTextAreaElement).value).toBe('sem cifra');
  });

  it('corrects a field and removes a song', async () => {
    const user = userEvent.setup();
    await renderApp(<SongImportScreen />, asModerator);
    await paste(user, 'G\nLuz');
    const song = await screen.findByRole('article', { name: 'Música sem título' });
    await user.type(within(song).getByLabelText('Título'), 'Nova');
    await waitFor(() => expect(screen.getByRole('article', { name: 'Nova' })).toBeTruthy());

    await user.click(screen.getByRole('button', { name: 'Remover do lote: Nova' }));
    expect(screen.getByText(/O lote está vazio/)).toBeTruthy();
  });
});
