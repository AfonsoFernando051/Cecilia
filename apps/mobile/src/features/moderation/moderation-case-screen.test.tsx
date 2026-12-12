import { createMockApiClient, MOCK_IDS } from '@missa/api-client/mock';
import { fireEvent, screen } from '@testing-library/react-native';
import { fillAuthorization } from '../../test/authorization';
import { renderApp } from '../../test/render-app';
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
  it('approves a new song only with the whole authorization', async () => {
    const { mock } = await open(songs.pending);
    await screen.findByRole('button', { name: 'Aprovar e publicar' });

    await press('Aprovar e publicar');
    for (const problem of [
      'Informe quem autorizou.',
      'Informe a evidência da autorização.',
      'Informe a atribuição exigida.',
      'Informe o território: códigos de país, como BR, ou "mundo".',
      'Informe a validade ou marque "Sem prazo definido".',
      'Confirme que a autorização cobre a exibição da letra e da cifra.',
    ]) {
      expect(screen.getByText(problem)).toBeTruthy();
    }

    await fillAuthorization();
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

  it('tells the moderator the song is theirs, and still asks for the authorization', async () => {
    const { mock, id } = await sentByTheModerator();
    await renderApp(<ModerationCaseScreen songId={id} />, { mock });

    expect(await screen.findByText(/Você enviou esta cifra/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Aprovar e publicar' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Recusar' })).toBeTruthy();
    expect(screen.getByLabelText(/Quem autorizou/)).toBeTruthy();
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

  it('records the territory, the term and the uses that were chosen', async () => {
    const { mock } = await open(songs.pending);
    await screen.findByRole('button', { name: 'Aprovar e publicar' });

    await fireEvent.changeText(screen.getByLabelText('Quem autorizou'), 'Herdeira da autora');
    await fireEvent.changeText(screen.getByLabelText('Evidência da autorização'), 'Carta 7');
    await fireEvent.changeText(
      screen.getByLabelText('Atribuição exigida'),
      'Letra de Autora fictícia.',
    );
    await fireEvent.changeText(screen.getByLabelText('Território'), 'br, pt');
    await fireEvent.changeText(screen.getByLabelText('Válida até (AAAA-MM-DD)'), '2099-12-31');
    await fireEvent(
      screen.getByLabelText('A autorização cobre a exibição da letra e da cifra'),
      'valueChange',
      true,
    );
    await fireEvent(screen.getByLabelText('Exportação em PDF'), 'valueChange', true);
    await press('Aprovar e publicar');

    expect(await screen.findByText('Cifra aprovada e publicada.')).toBeTruthy();
    expect((await mock.client.moderation.get(songs.pending)).rights).toEqual({
      grantor: 'Herdeira da autora',
      evidence: 'Carta 7',
      attribution: 'Letra de Autora fictícia.',
      territory: ['BR', 'PT'],
      expiresOn: '2099-12-31',
      uses: { display: true, transposition: false, offline: false, pdfExport: true },
    });
  });

  it('shows the recorded authorization of a song that is already published', async () => {
    await open(songs.morningLight);

    expect(await screen.findByText('Autorização registrada')).toBeTruthy();
    for (const text of [
      'Autor fictício (demonstração)',
      'Autorização fictícia de demonstração',
      'Mundo todo',
      'Sem prazo definido',
      'Exibição da letra e da cifra',
      'Cópia offline',
    ]) {
      expect(screen.getByText(text)).toBeTruthy();
    }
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
});
