import { MOCK_IDS } from '@missa/api-client/mock';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { router, setLocation } from '../../test/next-navigation';
import { renderApp } from '../../test/render-app';
import { NewVersionScreen } from './new-version-screen';

const { songs, users } = MOCK_IDS;
const sheet = () => screen.findByLabelText('Cifra em ChordPro') as Promise<HTMLTextAreaElement>;
/** Os nomes das caixas marcadas num grupo de marcações. */
const checked = (group: string) =>
  within(screen.getByRole('group', { name: group }))
    .getAllByRole<HTMLInputElement>('checkbox')
    .filter((box) => box.checked)
    .map((box) => box.closest('label')?.textContent?.trim());

describe('NewVersionScreen', () => {
  it('starts from the current version and keeps the title fixed', async () => {
    await renderApp(<NewVersionScreen songId={songs.morningLight} />);

    expect((await sheet()).value).toContain('Luz da ma[D/F#]nhã');
    expect(screen.getByRole('heading', { level: 1, name: 'Nova versão' })).toBeTruthy();
    expect(screen.getByText('Luz da Manhã')).toBeTruthy();
    expect(screen.queryByLabelText('Título')).toBeNull();
  });

  it('starts from the moments, seasons and categories the song has', async () => {
    await renderApp(<NewVersionScreen songId={songs.morningLight} />);
    await sheet();

    expect(checked('Categorias')).toEqual(['Missa', 'Animação']);
    expect(checked('Momentos indicados')).toEqual(['Entrada']);
    expect(screen.getByText(/só mudam na música quando a moderação aprovar/)).toBeTruthy();
  });

  it('prefills and proposes the ordered artist credits', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<NewVersionScreen songId={songs.morningLight} />);
    await sheet();
    const field = screen.getByLabelText('Artista ou autor');
    expect((field as HTMLInputElement).value).toBeTruthy();
    await user.clear(field);
    await user.type(field, 'Novo coral');
    await user.click(screen.getByRole('button', { name: 'Adicionar artista' }));
    await user.type(screen.getByLabelText('Artista ou autor 2'), 'Outra voz');
    await user.click(screen.getByRole('checkbox', { name: /Declaro que tenho autorização/ }));

    await user.click(screen.getByRole('button', { name: 'Enviar para moderação' }));

    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledWith(`/songs/${songs.morningLight}`),
    );
    const detail = await mock.client.songs.get(songs.morningLight);
    expect(detail.proposed?.proposedArtists).toEqual(['Novo coral', 'Outra voz']);
    expect(detail.song.artist).not.toContain('Novo coral');
  });

  it('sends the categories changed with the version, which only apply once it is approved', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<NewVersionScreen songId={songs.morningLight} />);
    await sheet();
    await user.click(screen.getByRole('checkbox', { name: 'Missa' }));
    await user.click(screen.getByRole('checkbox', { name: 'Adoração' }));
    await user.click(screen.getByRole('checkbox', { name: /Declaro que tenho autorização/ }));

    await user.click(screen.getByRole('button', { name: 'Enviar para moderação' }));

    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledWith(`/songs/${songs.morningLight}`),
    );
    const detail = await mock.client.songs.get(songs.morningLight);
    expect(detail.proposed?.proposedTags).toEqual({
      moments: [],
      seasons: [],
      themes: ['animation', 'adoration'],
    });
    expect(detail.song.tags.themes).toEqual(['mass', 'animation']);
  });

  it('proposes no change to the categories left as they were', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<NewVersionScreen songId={songs.morningLight} />);
    fireEvent.change(await sheet(), { target: { value: '[G]Letra nova fictícia' } });
    await user.click(screen.getByRole('checkbox', { name: /Declaro que tenho autorização/ }));

    await user.click(screen.getByRole('button', { name: 'Enviar para moderação' }));

    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledWith(`/songs/${songs.morningLight}`),
    );
    expect(
      (await mock.client.songs.get(songs.morningLight)).proposed?.proposedTags,
    ).toBeUndefined();
  });

  it('requires the rights declaration', async () => {
    const user = userEvent.setup();
    await renderApp(<NewVersionScreen songId={songs.morningLight} />);
    await sheet();

    await user.click(screen.getByRole('button', { name: 'Enviar para moderação' }));

    expect(screen.getByText('Confirme a autorização para enviar.')).toBeTruthy();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('sends the proposal to moderation and goes back to the song', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<NewVersionScreen songId={songs.morningLight} />);
    fireEvent.change(await sheet(), { target: { value: '[A]Letra nova fictícia' } });
    await user.selectOptions(screen.getByLabelText('Tom original'), 'A');
    await user.click(screen.getByRole('checkbox', { name: /Declaro que tenho autorização/ }));

    await user.click(screen.getByRole('button', { name: 'Enviar para moderação' }));

    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledWith(`/songs/${songs.morningLight}`),
    );
    const detail = await mock.client.songs.get(songs.morningLight);
    expect(detail.proposed).toMatchObject({ revision: 3, originalKey: 'A', status: 'pending' });
    expect(detail.latest.revision).toBe(2);
  });

  it('sends the links typed with the version, which only apply once it is approved', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<NewVersionScreen songId={songs.morningLight} />);
    await sheet();
    const link = 'https://youtu.be/abcDEF12_-3';
    expect(screen.getByText(/Em branco, o link atual não muda/)).toBeTruthy();
    await user.type(screen.getByLabelText('Link do YouTube (opcional)'), link);
    await user.click(screen.getByRole('checkbox', { name: /Declaro que tenho autorização/ }));

    await user.click(screen.getByRole('button', { name: 'Enviar para moderação' }));

    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledWith(`/songs/${songs.morningLight}`),
    );
    const detail = await mock.client.songs.get(songs.morningLight);
    expect(detail.proposed?.proposedLinks).toEqual({ youtube: link, spotify: null });
    expect(detail.song.links.youtube).not.toBe(link);
  });

  it('points at a link that is not of its service and sends nothing', async () => {
    const user = userEvent.setup();
    await renderApp(<NewVersionScreen songId={songs.morningLight} />);
    await sheet();
    await user.type(screen.getByLabelText('Link do Spotify (opcional)'), 'https://example.com/x');
    await user.click(screen.getByRole('checkbox', { name: /Declaro que tenho autorização/ }));

    await user.click(screen.getByRole('button', { name: 'Enviar para moderação' }));

    expect(await screen.findByText('Use um link https de faixa do Spotify.')).toBeTruthy();
    expect(router.replace).not.toHaveBeenCalled();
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
    expect(screen.getByRole('link', { name: 'Voltar à música' }).getAttribute('href')).toBe(
      `/songs/${songs.morningLight}`,
    );
  });

  it('does not reveal songs the user cannot see', async () => {
    await renderApp(<NewVersionScreen songId={songs.pending} />, { userId: users.bruno });

    expect(await screen.findByText('Não encontrado')).toBeTruthy();
  });
});

describe('NewVersionScreen: another sheet of the same song (BR58)', () => {
  const kinds = () => within(screen.getByRole('group', { name: 'Qual cifra você vai enviar' }));

  it('starts the first simplified from the complete one and sends it as simplified', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<NewVersionScreen songId={songs.morningLight} />);
    await sheet();

    await user.click(kinds().getByRole('button', { name: 'Simplificada' }));
    expect((await sheet()).value).toContain('Luz da ma[D/F#]nhã');
    fireEvent.change(await sheet(), { target: { value: '[G]Luz da manhã' } });
    await user.click(screen.getByRole('checkbox', { name: /Declaro que tenho autorização/ }));
    await user.click(screen.getByRole('button', { name: 'Enviar para moderação' }));

    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledWith(`/songs/${songs.morningLight}`),
    );
    const detail = await mock.client.songs.get(songs.morningLight);
    expect(detail.proposed).toMatchObject({ kind: 'simplified', chordPro: '[G]Luz da manhã' });
    expect(detail.latest.kind).toBe('complete');
  });

  it('starts the first riff blank, from the sheet that was open', async () => {
    setLocation(`/songs/${songs.morningLight}/new-version`, 'version=riff');
    await renderApp(<NewVersionScreen songId={songs.morningLight} />);

    expect((await sheet()).value).toBe('');
    expect(kinds().getByRole('button', { name: 'Riff', pressed: true })).toBeTruthy();
  });
});
