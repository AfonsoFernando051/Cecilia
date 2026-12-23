import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { router } from '../../test/next-navigation';
import { renderApp } from '../../test/render-app';
import { PlaylistScreen } from './playlist-screen';
import { chooseCapo } from '../../test/choose-capo';

const MERCY = 'song-mercy';
const PRESENCE = 'song-presence';
const MORNING = MOCK_IDS.songs.morningLight;
const MERCY_TITLE = 'Perdão, Senhor (exemplo)';

let playlistId = '';

/** A tela só conhece o ID depois que o servidor simulado cria a playlist. */
const Screen = () => <PlaylistScreen playlistId={playlistId} />;

async function withSongs(mock: MockApiClient, songIds: string[] = [MERCY, PRESENCE, MORNING]) {
  const created = await mock.client.playlists.create({ name: 'Ensaio de sábado' });
  if (songIds.length > 0) {
    await mock.client.playlists.save(created.id, { name: created.name, songIds, revision: 1 });
  }
  playlistId = created.id;
}

const rows = async () => {
  const list = await screen.findByRole('list', { name: 'Músicas da playlist' });
  return within(list).getAllByRole('listitem');
};
const titles = async () =>
  (await rows()).map((row) => within(row).getAllByRole('heading', { level: 2 })[0]?.textContent);

beforeEach(() => {
  router.push.mockClear();
});

describe('PlaylistScreen (BR33, BR35)', () => {
  it('shows the name and the songs in order, with artist and original key', async () => {
    await renderApp(<Screen />, { setup: (mock) => withSongs(mock) });

    expect(await screen.findByRole('heading', { level: 1, name: 'Ensaio de sábado' })).toBeTruthy();
    expect(screen.getByText('3 músicas')).toBeTruthy();
    expect(await titles()).toEqual([MERCY_TITLE, 'Presença', 'Luz da Manhã']);
    expect(within((await rows())[2] as HTMLElement).getByText(/Tom G/)).toBeTruthy();
  });

  it('opens the musician mode on the playlist, or from a given song', async () => {
    await renderApp(<Screen />, { setup: (mock) => withSongs(mock) });

    const open = await screen.findByRole('link', { name: 'Abrir no modo músico' });
    expect(open.getAttribute('href')).toBe(`/play/playlist/${playlistId}`);
    const from = screen.getByRole('link', { name: 'Tocar a partir de Presença' });
    expect(from.getAttribute('href')).toBe(`/play/playlist/${playlistId}?item=2`);
  });

  it('offers to create an event with the playlist', async () => {
    await renderApp(<Screen />, { setup: (mock) => withSongs(mock) });

    const link = await screen.findByRole('link', { name: 'Criar evento com esta playlist' });
    expect(link.getAttribute('href')).toBe(`/events/new?playlist=${playlistId}`);
  });

  it('offers no event to who cannot create events in the ministry in use', async () => {
    await renderApp(<Screen />, {
      userId: MOCK_IDS.users.bruno,
      setup: (mock) => withSongs(mock),
    });

    expect(await screen.findByRole('link', { name: 'Abrir no modo músico' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Criar evento com esta playlist' })).toBeNull();
  });

  it('has nothing to play or to turn into an event while it is empty', async () => {
    await renderApp(<Screen />, { setup: (mock) => withSongs(mock, []) });

    expect(await screen.findByText(/Esta playlist está vazia/)).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Abrir no modo músico' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Criar evento com esta playlist' })).toBeNull();
  });

  it('adds a song found in the Library to the end of the playlist', async () => {
    const user = userEvent.setup();
    await renderApp(<Screen />, { setup: (mock) => withSongs(mock, [MERCY]) });
    await screen.findByRole('list', { name: 'Músicas da playlist' });

    await user.type(screen.getByLabelText('Buscar na Biblioteca'), 'Luz da');
    await user.click(await screen.findByRole('button', { name: 'Adicionar Luz da Manhã' }));

    await waitFor(async () => expect(await titles()).toEqual([MERCY_TITLE, 'Luz da Manhã']));
    expect(await screen.findByText('Já está na playlist')).toBeTruthy();
  });

  it('moves a song up and down', async () => {
    const user = userEvent.setup();
    await renderApp(<Screen />, { setup: (mock) => withSongs(mock) });
    await titles();

    await user.click(screen.getByRole('button', { name: 'Subir Luz da Manhã' }));
    await waitFor(async () =>
      expect(await titles()).toEqual([MERCY_TITLE, 'Luz da Manhã', 'Presença']),
    );
    await user.click(screen.getByRole('button', { name: `Descer ${MERCY_TITLE}` }));

    await waitFor(async () =>
      expect(await titles()).toEqual(['Luz da Manhã', MERCY_TITLE, 'Presença']),
    );
  });

  it('cannot move the first song up or the last one down', async () => {
    await renderApp(<Screen />, { setup: (mock) => withSongs(mock) });
    await titles();

    expect(
      (screen.getByRole('button', { name: `Subir ${MERCY_TITLE}` }) as HTMLButtonElement).disabled,
    ).toBe(true);
    expect(
      (screen.getByRole('button', { name: 'Descer Luz da Manhã' }) as HTMLButtonElement).disabled,
    ).toBe(true);
  });

  it('takes a song out of the playlist, not out of the Library', async () => {
    const user = userEvent.setup();
    const rendered = await renderApp(<Screen />, { setup: (mock) => withSongs(mock) });
    await titles();

    await user.click(screen.getByRole('button', { name: 'Tirar Presença da playlist' }));

    await waitFor(async () => expect(await titles()).toEqual([MERCY_TITLE, 'Luz da Manhã']));
    expect((await rendered.mock.client.songs.get(PRESENCE)).song.status).toBe('published');
  });

  it('renames the playlist', async () => {
    const user = userEvent.setup();
    await renderApp(<Screen />, { setup: (mock) => withSongs(mock) });
    await titles();

    await user.click(screen.getByRole('button', { name: 'Renomear' }));
    const field = screen.getByLabelText('Novo nome da playlist');
    await user.clear(field);
    await user.type(field, 'Adoração de domingo');
    await user.click(screen.getByRole('button', { name: 'Salvar nome' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Adoração de domingo' }),
    ).toBeTruthy();
    expect(screen.queryByLabelText('Novo nome da playlist')).toBeNull();
  });

  it('deletes the playlist after asking, and goes back to the list', async () => {
    const user = userEvent.setup();
    const rendered = await renderApp(<Screen />, { setup: (mock) => withSongs(mock) });
    await titles();

    await user.click(screen.getByRole('button', { name: 'Excluir playlist' }));
    expect(
      screen.getByText(
        'Excluir a playlist "Ensaio de sábado"? As músicas continuam na Biblioteca.',
      ),
    ).toBeTruthy();
    expect(await rendered.mock.client.playlists.list()).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'Excluir' }));

    await waitFor(() => expect(router.push).toHaveBeenCalledWith('/playlists'));
    expect(await rendered.mock.client.playlists.list()).toEqual([]);
  });

  it('downloads the playlist to use it without a connection (BR36)', async () => {
    const user = userEvent.setup();
    await renderApp(<Screen />, { setup: (mock) => withSongs(mock) });
    await titles();

    await user.click(await screen.findByRole('button', { name: 'Baixar playlist (simulado)' }));

    expect(await screen.findByText(/Baixado · revisão 2/)).toBeTruthy();
  });

  it('says a playlist that is not the account’s does not exist', async () => {
    await renderApp(<Screen />, {
      userId: MOCK_IDS.users.bruno,
      setup: async (mock) => {
        await mock.controls.signInAs(MOCK_IDS.users.ana);
        await withSongs(mock);
        await mock.controls.signInAs(MOCK_IDS.users.bruno);
      },
    });

    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.queryByRole('heading', { level: 1, name: 'Ensaio de sábado' })).toBeNull();
  });
});

it('edits the capo of an existing item without duplicating it', async () => {
  const { mock } = await renderApp(<Screen />, { setup: (mock) => withSongs(mock, [MORNING]) });
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: 'Tom e capotraste' }));
  await chooseCapo(user, 'Capotraste', 2);
  await user.click(screen.getByRole('button', { name: 'Salvar ajuste' }));
  await waitFor(async () =>
    expect((await mock.client.playlists.get(playlistId)).songs.map((s) => s.arrangement)).toEqual([
      { key: 'G', capo: 2 },
    ]),
  );
});
