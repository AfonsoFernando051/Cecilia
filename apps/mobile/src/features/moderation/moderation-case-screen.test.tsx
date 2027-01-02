import { createMockApiClient, MOCK_IDS } from '@missa/api-client/mock';
import { fireEvent, screen } from '@testing-library/react-native';
import { SPOTIFY, YOUTUBE } from '../../test/linked-songs';
import { renderApp } from '../../test/render-app';
import { scrollingContent } from '../../test/scrolling-content';
import { ModerationCaseScreen } from './moderation-case-screen';

const { songs, users } = MOCK_IDS;
const open = (songId: string, userId: string = users.carla) =>
  renderApp(<ModerationCaseScreen songId={songId} />, { userId });
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

/** Um servidor simulado com uma cifra enviada pela própria moderadora. */
async function sentByTheModerator() {
  const mock = createMockApiClient({ latencyMs: 0 });
  await mock.controls.signInAs(users.carla);
  const { id } = await mock.client.songs.submit({
    title: 'Canção da moderação (fictícia)',
    artists: ['Autor fictício'],
    chordPro: '[G]Letra fictícia',
    originalKey: 'G',
    moments: [],
    seasons: [],
    links: { youtube: null, spotify: null },
  });
  return { mock, id };
}

describe('ModerationCaseScreen', () => {
  it('points out the problems of the sheet to whoever reviews it', async () => {
    await renderApp(<ModerationCaseScreen songId={songs.morningLight} />, {
      userId: users.carla,
      setup: async (mock) => {
        await mock.controls.signInAs(users.ana);
        await mock.client.songs.proposeVersion(songs.morningLight, {
          chordPro: '[G]Proposta [BM]fictícia',
          originalKey: 'G',
        });
        await mock.controls.signInAs(users.carla);
      },
    });

    expect(await screen.findByText(/^Linha 1: acorde com “M” maiúsculo/)).toBeTruthy();
  });

  it('approves a new song and publishes it', async () => {
    const { mock } = await open(songs.pending);
    await screen.findByRole('button', { name: 'Aprovar e publicar' });

    await press('Aprovar e publicar');

    expect(await screen.findByText('Cifra aprovada e publicada.')).toBeTruthy();
    expect((await mock.client.songs.get(songs.pending)).song.status).toBe('published');
  });

  it('shows the links proposed with a version and tells they only apply once approved', async () => {
    const mock = createMockApiClient({ latencyMs: 0 });
    await mock.controls.signInAs(users.ana);
    await mock.client.songs.proposeVersion(songs.morningLight, {
      chordPro: '[G]Proposta fictícia',
      originalKey: 'G',
      links: { youtube: 'https://youtu.be/abcDEF12_-3' },
    });
    await mock.controls.signInAs(users.carla);

    await renderApp(<ModerationCaseScreen songId={songs.morningLight} />, { mock });

    expect(await screen.findByText('Links propostos')).toBeTruthy();
    expect(screen.getByText(/só valem na música se você aprovar/)).toBeTruthy();
  });

  it('shows no proposed links when the version brings none', async () => {
    const mock = createMockApiClient({ latencyMs: 0 });
    await mock.controls.signInAs(users.ana);
    await mock.client.songs.proposeVersion(songs.morningLight, {
      chordPro: '[G]Proposta fictícia',
      originalKey: 'G',
    });
    await mock.controls.signInAs(users.carla);

    await renderApp(<ModerationCaseScreen songId={songs.morningLight} />, { mock });

    await screen.findByText('Em análise');
    expect(screen.queryByText('Links propostos')).toBeNull();
  });

  it('tells the moderator the song is theirs, and lets them decide', async () => {
    const { mock, id } = await sentByTheModerator();
    await renderApp(<ModerationCaseScreen songId={id} />, { mock });

    expect(await screen.findByText(/Você enviou esta cifra/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Aprovar e publicar' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Recusar' })).toBeTruthy();
  });

  it('shows the moments and seasons to check before approving', async () => {
    await open(songs.pending);

    expect(await screen.findByText('Momentos indicados: Entrada')).toBeTruthy();
    expect(screen.getByText('Tempos litúrgicos indicados: qualquer tempo')).toBeTruthy();
    expect(screen.getByText('Categorias indicadas: Missa')).toBeTruthy();
  });

  it('lets the moderator correct the moments, seasons and categories', async () => {
    const { mock } = await open(songs.pending);
    await screen.findByRole('button', { name: 'Salvar marcações' });

    await fireEvent(screen.getByLabelText('Comunhão'), 'valueChange', true);
    await fireEvent(screen.getByLabelText('Quaresma'), 'valueChange', true);
    await fireEvent(screen.getByLabelText('Nossa Senhora'), 'valueChange', true);
    await press('Salvar marcações');

    expect(await screen.findByText('Marcações salvas.')).toBeTruthy();
    // Um só editor: chaves repetidas entre vizinhos já o duplicaram na tela.
    expect(screen.getAllByRole('button', { name: 'Salvar marcações' })).toHaveLength(1);
    expect(await screen.findByText('Tempos litúrgicos indicados: Quaresma')).toBeTruthy();
    expect(screen.getByText('Categorias indicadas: Missa, Nossa Senhora')).toBeTruthy();
    expect((await mock.client.songs.get(songs.pending)).song.tags).toMatchObject({
      moments: ['entrance', 'communion'],
      seasons: ['lent'],
      themes: ['mass', 'our_lady'],
    });
  });

  it('shows the moments and seasons only while the category Mass is marked', async () => {
    const { mock } = await open(songs.pending);
    await screen.findByRole('button', { name: 'Salvar marcações' });
    expect(screen.getByLabelText('Comunhão')).toBeTruthy();

    await fireEvent(screen.getByLabelText('Missa'), 'valueChange', false);
    await fireEvent(screen.getByLabelText('Adoração'), 'valueChange', true);

    expect(screen.queryByLabelText('Comunhão')).toBeNull();
    expect(screen.queryByLabelText('Quaresma')).toBeNull();
    await press('Salvar marcações');
    expect(await screen.findByText('Marcações salvas.')).toBeTruthy();
    expect((await mock.client.songs.get(songs.pending)).song.tags).toMatchObject({
      moments: [],
      seasons: [],
      themes: ['adoration'],
    });
  });

  it('rejects with a reason', async () => {
    const { mock } = await open(songs.pending);
    await screen.findByRole('button', { name: 'Recusar' });

    await press('Recusar');
    expect(screen.getByText('Informe o motivo.')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Motivo da recusa'), 'Falta autorização');
    await press('Recusar');

    expect(await screen.findByText('Cifra recusada.')).toBeTruthy();
    expect((await mock.client.moderation.queue()).history[0]?.note).toBe('Falta autorização');
  });

  it('dismisses a report keeping the song', async () => {
    const { mock } = await open(songs.reported);

    await fireEvent.changeText(await screen.findByLabelText('Justificativa'), 'Conferida');
    await press('Arquivar denúncias');

    expect(await screen.findByText('Denúncias arquivadas.')).toBeTruthy();
    expect((await mock.client.moderation.queue()).reports).toEqual([]);
  });

  it('takes a song down after confirmation', async () => {
    const { mock } = await open(songs.reported);
    await fireEvent.changeText(await screen.findByLabelText('Justificativa'), 'Sem autorização');

    await press('Retirar do catálogo');
    await press('Confirmar retirada');

    expect(await screen.findByText('Música retirada do catálogo.')).toBeTruthy();
    expect((await mock.client.moderation.get(songs.reported)).song.status).toBe('removed');
  });

  it('is closed to people who are not moderators', async () => {
    await open(songs.pending, users.ana);

    expect(await screen.findByText('Área restrita a moderadores')).toBeTruthy();
  });
});

describe('links under review', () => {
  const video = 'https://youtu.be/abcDEF12_-3';

  it('lets the moderator hear and correct them before approving', async () => {
    const { mock } = await renderApp(<ModerationCaseScreen songId={songs.pending} />, {
      userId: users.carla,
      setup: (api) =>
        api.client.moderation.setSongLinks(songs.pending, { youtube: video, spotify: null }),
    });

    expect(await screen.findByRole('button', { name: 'Abrir no YouTube' })).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Link do YouTube'), '');
    await press('Salvar links');

    expect(await screen.findByText('Links salvos.')).toBeTruthy();
    expect((await mock.client.songs.get(songs.pending)).song.links.youtube).toBeNull();
  });

  it('says what a field accepts', async () => {
    await open(songs.pending);

    await fireEvent.changeText(await screen.findByLabelText('Link do YouTube'), SPOTIFY);
    await press('Salvar links');

    expect(screen.getByText('Use um link https de vídeo do YouTube.')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Link do YouTube'), YOUTUBE);
    expect(screen.queryByText('Use um link https de vídeo do YouTube.')).toBeNull();
  });

  it('keeps the confirmation out of the scrolling area, where it cannot be pushed away', async () => {
    await open(songs.pending);

    await fireEvent.changeText(await screen.findByLabelText('Link do YouTube'), YOUTUBE);
    await press('Salvar links');
    await screen.findByText('Links salvos.');

    expect(scrollingContent()).not.toContain('Links salvos.');
    await fireEvent.changeText(screen.getByLabelText('Link do Spotify'), SPOTIFY);
    expect(screen.queryByText('Links salvos.')).toBeNull();
  });
});

describe('artists and tags proposed with a version', () => {
  it('shows them apart, as valid only if the moderator approves', async () => {
    const mock = createMockApiClient({ latencyMs: 0 });
    await mock.controls.signInAs(users.ana);
    await mock.client.songs.proposeVersion(songs.morningLight, {
      chordPro: '[G]Proposta fictícia',
      originalKey: 'G',
      artists: ['Dupla Nova', 'Outra voz'],
      tags: { moments: [], seasons: [], themes: ['adoration'] },
    });
    await mock.controls.signInAs(users.carla);

    await renderApp(<ModerationCaseScreen songId={songs.morningLight} />, { mock });

    expect(await screen.findByText('Marcações propostas')).toBeTruthy();
    expect(screen.getByText('Categorias indicadas: Adoração')).toBeTruthy();
    expect(screen.getAllByText(/só valem na música se você aprovar/)).toHaveLength(1);
    expect(screen.getByText('Artistas propostos')).toBeTruthy();
    expect(screen.getByText('Dupla Nova / Outra voz')).toBeTruthy();
  });
});

describe('principal or version, corrected by the moderation (BR58)', () => {
  it('associates a published song to its principal', async () => {
    const { mock } = await open(songs.morningLight);
    await fireEvent.press(await screen.findByRole('button', { name: /^Esta música é/ }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Versão de outra música' }));

    const search = screen.getByLabelText('Buscar a música principal');
    await fireEvent.changeText(search, 'pao e vinho');
    await fireEvent.press(await screen.findByRole('button', { name: /^Pão e Vinho, / }));
    await press('Salvar associação');

    expect(await screen.findByText('Associação salva.')).toBeTruthy();
    const { versionOf } = (await mock.client.songs.get(songs.morningLight)).song;
    expect(versionOf).toMatchObject({ kind: 'complete', main: { title: 'Pão e Vinho' } });
  });
});
