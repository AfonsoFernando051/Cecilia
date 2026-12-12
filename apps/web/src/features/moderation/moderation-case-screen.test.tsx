import { createMockApiClient, MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { fillAuthorization } from '../../test/authorization';
import { renderApp } from '../../test/render-app';
import { ModerationCaseScreen } from './moderation-case-screen';

const { songs, users } = MOCK_IDS;
const asModerator = { userId: users.carla };

async function proposeAsAuthor(mock: MockApiClient) {
  await mock.controls.signInAs(users.ana);
  await mock.client.songs.proposeVersion(songs.morningLight, {
    chordPro: '[G]Proposta fictícia',
    originalKey: 'G',
  });
  await mock.controls.signInAs(users.carla);
}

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
    const user = userEvent.setup();
    const { mock } = await renderApp(<ModerationCaseScreen songId={songs.pending} />, asModerator);
    const approve = await screen.findByRole('button', { name: 'Aprovar e publicar' });

    await user.click(approve);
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

    await fillAuthorization(user);
    await user.click(approve);

    expect(await screen.findByText('Cifra aprovada e publicada.')).toBeTruthy();
    expect((await mock.client.songs.get(songs.pending)).song.status).toBe('published');
    expect(screen.queryByRole('button', { name: 'Aprovar e publicar' })).toBeNull();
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
    await renderApp(<ModerationCaseScreen songId={songs.pending} />, asModerator);

    expect(await screen.findByText('Momentos indicados: Entrada')).toBeTruthy();
    expect(screen.getByText('Tempos litúrgicos indicados: qualquer tempo')).toBeTruthy();
    expect(screen.getByText('Categorias indicadas: Missa')).toBeTruthy();
  });

  it('lets the moderator correct the moments, seasons and categories', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<ModerationCaseScreen songId={songs.pending} />, asModerator);
    await screen.findByRole('button', { name: 'Salvar marcações' });

    await user.click(screen.getByRole('checkbox', { name: 'Comunhão' }));
    await user.click(screen.getByRole('checkbox', { name: 'Quaresma' }));
    await user.click(screen.getByRole('checkbox', { name: 'Nossa Senhora' }));
    await user.click(screen.getByRole('button', { name: 'Salvar marcações' }));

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
    const user = userEvent.setup();
    const { mock } = await renderApp(<ModerationCaseScreen songId={songs.pending} />, asModerator);
    await screen.findByRole('button', { name: 'Salvar marcações' });
    expect(screen.getByRole('checkbox', { name: 'Comunhão' })).toBeTruthy();

    await user.click(screen.getByRole('checkbox', { name: 'Missa' }));
    await user.click(screen.getByRole('checkbox', { name: 'Adoração' }));

    expect(screen.queryByRole('checkbox', { name: 'Comunhão' })).toBeNull();
    expect(screen.queryByRole('checkbox', { name: 'Quaresma' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Salvar marcações' }));
    expect(await screen.findByText('Marcações salvas.')).toBeTruthy();
    expect((await mock.client.songs.get(songs.pending)).song.tags).toMatchObject({
      moments: [],
      seasons: [],
      themes: ['adoration'],
    });
  });

  it('records the territory, the term and the uses that were chosen', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<ModerationCaseScreen songId={songs.pending} />, asModerator);
    await screen.findByRole('button', { name: 'Aprovar e publicar' });

    await user.type(screen.getByLabelText('Quem autorizou'), 'Herdeira da autora');
    await user.type(screen.getByLabelText('Evidência da autorização'), 'Carta 7');
    await user.type(screen.getByLabelText('Atribuição exigida'), 'Letra de Autora fictícia.');
    await user.type(screen.getByLabelText('Território'), 'br, pt');
    await user.type(screen.getByLabelText('Válida até'), '2099-12-31');
    await user.click(screen.getByRole('checkbox', { name: /exibição da letra e da cifra/ }));
    await user.click(screen.getByRole('checkbox', { name: /Exportação em PDF/ }));
    await user.click(screen.getByRole('button', { name: 'Aprovar e publicar' }));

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

    expect(await screen.findByRole('heading', { name: 'Links propostos' })).toBeTruthy();
    expect(screen.getByText(/só valem na música se você aprovar/)).toBeTruthy();
  });

  it('shows no proposed links when the version brings none', async () => {
    const mock = createMockApiClient({ latencyMs: 0 });
    await proposeAsAuthor(mock);

    await renderApp(<ModerationCaseScreen songId={songs.morningLight} />, { mock });

    await screen.findByRole('heading', { name: 'Em análise' });
    expect(screen.queryByRole('heading', { name: 'Links propostos' })).toBeNull();
  });

  it('shows the recorded authorization of a song that is already published', async () => {
    await renderApp(<ModerationCaseScreen songId={songs.morningLight} />, asModerator);

    const section = await screen.findByRole('region', { name: 'Autorização registrada' });
    for (const text of [
      'Autor fictício (demonstração)',
      'Autorização fictícia de demonstração',
      'Mundo todo',
      'Sem prazo definido',
      'Exibição da letra e da cifra',
      'Cópia offline',
    ]) {
      expect(within(section).getByText(text)).toBeTruthy();
    }
  });

  it('compares the published version with the proposal and rejects with a reason', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<ModerationCaseScreen songId={songs.morningLight} />, {
      ...asModerator,
      setup: proposeAsAuthor,
    });
    expect(await screen.findByRole('heading', { name: 'Versão publicada' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Em análise' })).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Recusar' }));
    expect(screen.getByText('Informe o motivo.')).toBeTruthy();
    await user.type(screen.getByLabelText('Motivo da recusa'), 'Falta autorização');
    await user.click(screen.getByRole('button', { name: 'Recusar' }));

    expect(await screen.findByText('Cifra recusada.')).toBeTruthy();
    expect((await mock.client.moderation.queue()).history[0]?.note).toBe('Falta autorização');
  });

  it('dismisses a report keeping the song', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<ModerationCaseScreen songId={songs.reported} />, asModerator);

    await user.type(await screen.findByLabelText('Justificativa'), 'Autorização conferida');
    await user.click(screen.getByRole('button', { name: 'Arquivar denúncias' }));

    expect(await screen.findByText('Denúncias arquivadas.')).toBeTruthy();
    await waitFor(async () => expect((await mock.client.moderation.queue()).reports).toEqual([]));
  });

  it('takes a song down after confirmation', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<ModerationCaseScreen songId={songs.reported} />, asModerator);
    await user.type(await screen.findByLabelText('Justificativa'), 'Sem autorização');

    await user.click(screen.getByRole('button', { name: 'Retirar do catálogo' }));
    const dialog = await screen.findByRole('dialog', { name: 'Retirar do catálogo' });
    await user.click(within(dialog).getByRole('button', { name: 'Confirmar retirada' }));

    expect(await screen.findByText('Música retirada do catálogo.')).toBeTruthy();
    expect((await mock.client.moderation.get(songs.reported)).song.status).toBe('removed');
  });

  it('is closed to people who are not moderators', async () => {
    await renderApp(<ModerationCaseScreen songId={songs.pending} />);

    expect(await screen.findByText('Área restrita a moderadores')).toBeTruthy();
  });
});

describe('links under review', () => {
  const video = 'https://youtu.be/abcDEF12_-3';

  it('lets the moderator hear and correct them before approving', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<ModerationCaseScreen songId={songs.pending} />, {
      ...asModerator,
      setup: (api) =>
        api.client.moderation.setSongLinks(songs.pending, { youtube: video, spotify: null }),
    });

    expect(await screen.findByRole('button', { name: 'Abrir no YouTube' })).toBeTruthy();
    await user.clear(screen.getByLabelText('Link do YouTube'));
    await user.click(screen.getByRole('button', { name: 'Salvar links' }));

    expect(await screen.findByText('Links salvos.')).toBeTruthy();
    expect((await mock.client.songs.get(songs.pending)).song.links.youtube).toBeNull();
  });
});
