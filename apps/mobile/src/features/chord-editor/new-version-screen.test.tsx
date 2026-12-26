import { MOCK_IDS } from '@missa/api-client/mock';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router } from '../../test/router-mock';
import { renderApp } from '../../test/render-app';
import { NewVersionScreen } from './new-version-screen';

const { songs, users } = MOCK_IDS;
const sheet = () => screen.findByLabelText('Cifra em ChordPro');
const declare = () =>
  fireEvent(
    screen.getByLabelText('Declaro que tenho autorização para compartilhar'),
    'valueChange',
    true,
  );

describe('NewVersionScreen', () => {
  it('starts from the current version and keeps the title fixed', async () => {
    await renderApp(<NewVersionScreen songId={songs.morningLight} />);

    expect((await sheet()).props.value).toContain('Luz da ma[D/F#]nhã');
    expect(screen.getByText('Nova versão')).toBeTruthy();
    expect(screen.getByText('Luz da Manhã')).toBeTruthy();
    expect(screen.queryByLabelText('Título')).toBeNull();
  });

  it('starts from the moments, seasons and categories the song has', async () => {
    await renderApp(<NewVersionScreen songId={songs.morningLight} />);
    await sheet();

    for (const on of ['Missa', 'Animação', 'Entrada']) {
      expect(screen.getByLabelText(on).props.value).toBe(true);
    }
    expect(screen.getByLabelText('Adoração').props.value).toBe(false);
    expect(screen.getByText(/só mudam na música quando a moderação aprovar/)).toBeTruthy();
  });

  it('prefills and proposes the ordered artist credits', async () => {
    const { mock } = await renderApp(<NewVersionScreen songId={songs.morningLight} />);
    await sheet();
    const field = screen.getByLabelText('Artista ou autor');
    expect(field.props.value).toBeTruthy();
    await fireEvent.changeText(field, 'Novo coral');
    await fireEvent.press(screen.getByRole('button', { name: 'Adicionar artista' }));
    await fireEvent.changeText(screen.getByLabelText('Artista ou autor 2'), 'Outra voz');
    await declare();

    await fireEvent.press(screen.getByRole('button', { name: 'Enviar para moderação' }));

    await waitFor(() => expect(router.back).toHaveBeenCalled());
    const detail = await mock.client.songs.get(songs.morningLight);
    expect(detail.proposed?.proposedArtists).toEqual(['Novo coral', 'Outra voz']);
    expect(detail.song.artist).not.toContain('Novo coral');
  });

  it('sends the categories changed with the version, which only apply once it is approved', async () => {
    const { mock } = await renderApp(<NewVersionScreen songId={songs.morningLight} />);
    await sheet();
    await fireEvent(screen.getByLabelText('Missa'), 'valueChange', false);
    await fireEvent(screen.getByLabelText('Adoração'), 'valueChange', true);
    await declare();

    await fireEvent.press(screen.getByRole('button', { name: 'Enviar para moderação' }));

    await waitFor(() => expect(router.back).toHaveBeenCalled());
    const detail = await mock.client.songs.get(songs.morningLight);
    expect(detail.proposed?.proposedTags).toEqual({
      moments: [],
      seasons: [],
      themes: ['animation', 'adoration'],
    });
    expect(detail.song.tags.themes).toEqual(['mass', 'animation']);
  });

  it('proposes no change to the categories left as they were', async () => {
    const { mock } = await renderApp(<NewVersionScreen songId={songs.morningLight} />);
    await fireEvent.changeText(await sheet(), '[G]Letra nova fictícia');
    await declare();

    await fireEvent.press(screen.getByRole('button', { name: 'Enviar para moderação' }));

    await waitFor(() => expect(router.back).toHaveBeenCalled());
    expect(
      (await mock.client.songs.get(songs.morningLight)).proposed?.proposedTags,
    ).toBeUndefined();
  });

  it('requires the rights declaration', async () => {
    await renderApp(<NewVersionScreen songId={songs.morningLight} />);
    await sheet();

    await fireEvent.press(screen.getByRole('button', { name: 'Enviar para moderação' }));

    expect(screen.getByText('Confirme a autorização para enviar.')).toBeTruthy();
    expect(router.back).not.toHaveBeenCalled();
  });

  it('sends the proposal to moderation and goes back to the song', async () => {
    const { mock } = await renderApp(<NewVersionScreen songId={songs.morningLight} />);
    await fireEvent.changeText(await sheet(), '[A]Letra nova fictícia');
    await declare();

    await fireEvent.press(screen.getByRole('button', { name: 'Enviar para moderação' }));

    await waitFor(() => expect(router.back).toHaveBeenCalled());
    const detail = await mock.client.songs.get(songs.morningLight);
    expect(detail.proposed).toMatchObject({ revision: 3, status: 'pending' });
    expect(detail.latest.revision).toBe(2);
  });

  it('sends the links typed with the version, which only apply once it is approved', async () => {
    const { mock } = await renderApp(<NewVersionScreen songId={songs.morningLight} />);
    await sheet();
    const link = 'https://youtu.be/abcDEF12_-3';
    expect(screen.getByText(/Em branco, o link atual não muda/)).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Link do YouTube (opcional)'), link);
    await declare();

    await fireEvent.press(screen.getByRole('button', { name: 'Enviar para moderação' }));

    await waitFor(() => expect(router.back).toHaveBeenCalled());
    const detail = await mock.client.songs.get(songs.morningLight);
    expect(detail.proposed?.proposedLinks).toEqual({ youtube: link, spotify: null });
    expect(detail.song.links.youtube).not.toBe(link);
  });

  it('points at a link that is not of its service and sends nothing', async () => {
    await renderApp(<NewVersionScreen songId={songs.morningLight} />);
    await sheet();
    await fireEvent.changeText(
      screen.getByLabelText('Link do Spotify (opcional)'),
      'https://example.com/x',
    );
    await declare();

    await fireEvent.press(screen.getByRole('button', { name: 'Enviar para moderação' }));

    expect(await screen.findByText('Use um link https de faixa do Spotify.')).toBeTruthy();
    expect(router.back).not.toHaveBeenCalled();
  });

  it('explains that only who submitted the song or the moderation can propose', async () => {
    await renderApp(<NewVersionScreen songId={songs.morningLight} />, { userId: users.bruno });

    expect(await screen.findByText('Você não pode propor uma nova versão')).toBeTruthy();
    expect(
      screen.getByText('Só quem enviou a música ou a moderação propõe novas versões.'),
    ).toBeTruthy();
    expect(screen.queryByLabelText('Cifra em ChordPro')).toBeNull();
  });

  it('opens the editor to the moderation for a song without an author (BR06)', async () => {
    await renderApp(<NewVersionScreen songId={songs.guitarCircle} />, { userId: users.carla });

    expect(await screen.findByLabelText('Cifra em ChordPro')).toBeTruthy();
  });

  it('asks to wait while another proposal is in moderation', async () => {
    await renderApp(<NewVersionScreen songId={songs.morningLight} />, {
      setup: (mock) =>
        mock.client.songs.proposeVersion(songs.morningLight, {
          chordPro: '[G]Proposta fictícia',
          originalKey: 'G',
        }),
    });

    expect(await screen.findByText('Há uma versão aguardando moderação')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar à música' }));
    expect(router.back).toHaveBeenCalled();
  });

  it('does not reveal songs the user cannot see', async () => {
    await renderApp(<NewVersionScreen songId={songs.pending} />, { userId: users.bruno });

    expect(await screen.findByText('Não encontrado')).toBeTruthy();
  });
});

describe('NewVersionScreen: another sheet of the same song (BR58)', () => {
  it('sends the simplified sheet as simplified', async () => {
    const { mock } = await renderApp(
      <NewVersionScreen songId={songs.morningLight} sheet="simplified" />,
    );
    await fireEvent.changeText(await sheet(), '[G]Luz da manhã');
    await declare();

    await fireEvent.press(screen.getByRole('button', { name: 'Enviar para moderação' }));

    await waitFor(() => expect(router.back).toHaveBeenCalled());
    const detail = await mock.client.songs.get(songs.morningLight);
    expect(detail.proposed).toMatchObject({ kind: 'simplified', chordPro: '[G]Luz da manhã' });
  });

  it('starts the first riff blank', async () => {
    await renderApp(<NewVersionScreen songId={songs.morningLight} />);
    await sheet();

    await fireEvent.press(screen.getByRole('togglebutton', { name: 'Riff' }));

    expect((await sheet()).props.value).toBe('');
  });
});
