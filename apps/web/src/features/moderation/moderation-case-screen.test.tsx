import { createMockApiClient, MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { SPOTIFY } from '../../test/linked-songs';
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
  it('points out the problems of the sheet to whoever reviews it', async () => {
    await renderApp(<ModerationCaseScreen songId={songs.morningLight} />, {
      ...asModerator,
      setup: async (mock) => {
        await mock.controls.signInAs(users.ana);
        await mock.client.songs.proposeVersion(songs.morningLight, {
          chordPro: '[G]Proposta [BM]fictícia',
          originalKey: 'G',
        });
        await mock.controls.signInAs(users.carla);
      },
    });

    const problems = await screen.findByRole('list', { name: 'Problemas na cifra' });
    expect(within(problems).getAllByRole('listitem')).toHaveLength(1);
    expect(problems.textContent).toMatch(/^Linha 1: acorde com “M” maiúsculo/);
  });

  it('approves a new song and publishes it', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<ModerationCaseScreen songId={songs.pending} />, asModerator);

    await user.click(await screen.findByRole('button', { name: 'Aprovar e publicar' }));

    expect(await screen.findByText('Cifra aprovada e publicada.')).toBeTruthy();
    expect((await mock.client.songs.get(songs.pending)).song.status).toBe('published');
    expect(screen.queryByRole('button', { name: 'Aprovar e publicar' })).toBeNull();
  });

  it('tells the moderator the song is theirs, and lets them decide', async () => {
    const { mock, id } = await sentByTheModerator();
    await renderApp(<ModerationCaseScreen songId={id} />, { mock });

    expect(await screen.findByText(/Você enviou esta cifra/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Aprovar e publicar' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Recusar' })).toBeTruthy();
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

  it('compares the published version with the proposal and rejects with a reason', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<ModerationCaseScreen songId={songs.morningLight} />, {
      ...asModerator,
      setup: proposeAsAuthor,
    });
    expect(await screen.findByRole('heading', { name: 'Cifra publicada' })).toBeTruthy();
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

  it('tells the moderator what a field accepts', async () => {
    const user = userEvent.setup();
    await renderApp(<ModerationCaseScreen songId={songs.pending} />, asModerator);

    await user.click(await screen.findByLabelText('Link do YouTube'));
    await user.paste(SPOTIFY);
    await user.click(screen.getByRole('button', { name: 'Salvar links' }));

    expect(screen.getByText('Use um link https de vídeo do YouTube.')).toBeTruthy();
  });

  it('scrolls to the confirmation once the new buttons are on the page', async () => {
    const buttonsWhenScrolled: boolean[] = [];
    // O jsdom não rola a página: registra o que já havia nela a cada pedido de rolagem.
    Element.prototype.scrollIntoView = function () {
      buttonsWhenScrolled.push(!!screen.queryByRole('button', { name: 'Abrir no YouTube' }));
    };
    const user = userEvent.setup();
    await renderApp(<ModerationCaseScreen songId={songs.pending} />, asModerator);

    await user.click(await screen.findByLabelText('Link do YouTube'));
    await user.paste(video);
    await user.click(screen.getByRole('button', { name: 'Salvar links' }));
    await screen.findByRole('button', { name: 'Abrir no YouTube' });
    await screen.findByText('Links salvos.');

    await waitFor(() => expect(buttonsWhenScrolled.at(-1)).toBe(true));
    Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
  });
});

describe('artists and tags proposed with a version', () => {
  it('shows them apart, as valid only if the moderator approves', async () => {
    await renderApp(<ModerationCaseScreen songId={songs.morningLight} />, {
      ...asModerator,
      setup: async (api) => {
        await api.controls.signInAs(users.ana);
        await api.client.songs.proposeVersion(songs.morningLight, {
          chordPro: '[G]Proposta fictícia',
          originalKey: 'G',
          artists: ['Dupla Nova', 'Outra voz'],
          tags: { moments: [], seasons: [], themes: ['adoration'] },
        });
        await api.controls.signInAs(users.carla);
      },
    });

    const proposal = await screen.findByRole('region', { name: 'Marcações propostas' });
    expect(within(proposal).getByText('Categorias indicadas: Adoração')).toBeTruthy();
    expect(within(proposal).getByText(/só valem na música se você aprovar/)).toBeTruthy();
    expect(screen.getByText('Artistas propostos')).toBeTruthy();
    expect(screen.getByText('Dupla Nova / Outra voz')).toBeTruthy();
  });
});

describe('principal or version, corrected by the moderation (BR58)', () => {
  it('associates a published song to its principal', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(
      <ModerationCaseScreen songId={songs.morningLight} />,
      asModerator,
    );

    await user.selectOptions(
      await screen.findByLabelText('Esta música é'),
      'Versão de outra música',
    );
    const search = screen.getByLabelText('Buscar a música principal');
    await user.clear(search);
    await user.type(search, 'pao e vinho{Enter}');
    await user.click(await screen.findByRole('button', { name: /^Escolher Pão e Vinho/ }));
    await user.click(screen.getByRole('button', { name: 'Salvar associação' }));

    expect(await screen.findByText('Associação salva.')).toBeTruthy();
    const { versionOf } = (await mock.client.songs.get(songs.morningLight)).song;
    expect(versionOf).toMatchObject({ kind: 'complete', main: { title: 'Pão e Vinho' } });
  });
});
