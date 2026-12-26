import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { router } from '../../test/next-navigation';
import { renderApp } from '../../test/render-app';
import { SetlistSection } from './setlist-section';
import { chooseCapo } from '../../test/choose-capo';

const { events, users, songs } = MOCK_IDS;
const renderSunday = (userId: string = users.ana) =>
  renderApp(<SetlistSection eventId={events.sundayMass} eventType="mass" date="2026-12-06" />, {
    userId,
  });

/** Na missa, as músicas ficam sob o momento (h3); o título de cada uma leva à música. */
const list = () => screen.findByRole('region', { name: 'Repertório' });
const titles = (element: HTMLElement) =>
  within(element)
    .queryAllByRole('link')
    .map((link) => link.textContent);
const moments = (element: HTMLElement) =>
  within(element)
    .getAllByRole('heading', { level: 3 })
    .map((h) => h.textContent);
const itemMenu = async (user: ReturnType<typeof userEvent.setup>, song: string) =>
  user.click(screen.getByRole('button', { name: `Mais ações de ${song}` }));

describe('SetlistSection for editors', () => {
  it('reuses the repertoire of another event in the same ministry', async () => {
    await renderApp(
      <SetlistSection
        eventId={events.nextSundayMass}
        eventType="mass"
        date="2026-12-13"
        reuseMinistryId={MOCK_IDS.ministries.parish}
      />,
      {
        setup: async ({ client }) => {
          const target = await client.setlists.get(events.nextSundayMass);
          await client.setlists.saveDraft(
            events.nextSundayMass,
            { items: [] },
            target.draftVersion,
          );
        },
      },
    );
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Reaproveitar repertório' }));
    const dialog = screen.getByRole('dialog', { name: 'Reaproveitar repertório' });
    const source = await within(dialog).findByRole('button', { name: /Missa das 10h/ });
    expect(within(dialog).queryByRole('button', { name: /Ensaio geral|Missa jovem/ })).toBeNull();
    await user.click(source);
    expect(await screen.findByText('Repertório copiado para o rascunho.')).toBeTruthy();
    await waitFor(async () => expect(titles(await list())[0]).toBe('Luz da Manhã'));
    expect(screen.getByRole('button', { name: 'Salvar rascunho' })).toHaveProperty(
      'disabled',
      false,
    );
  });

  it('shows the draft in order and flags unpublished changes', async () => {
    await renderSunday();

    const items = await list();
    await waitFor(() => expect(titles(items)[0]).toBe('Luz da Manhã'));
    expect(titles(items)).toHaveLength(8);
    expect(moments(items).slice(0, 2)).toEqual(['Entrada', 'Ato penitencial']);
    // Momento sem música fica no lugar dele, com o atalho para escolher uma.
    expect(moments(items)).toContain('Salmo');
    expect(screen.getByRole('button', { name: 'Adicionar música em Salmo' })).toBeTruthy();
    expect(screen.getByText('Alterações não publicadas')).toBeTruthy();
    expect(screen.getByText('Publicado: revisão 1')).toBeTruthy();
    expect(screen.getByText(/Os músicos ainda veem a revisão 1\./)).toBeTruthy();
  });

  it('opens a published song in the musician mode of the event, at that song (RF46)', async () => {
    const user = userEvent.setup();
    await renderSunday();
    await waitFor(async () => expect(titles(await list())[0]).toBe('Luz da Manhã'));
    const addressOf = (song: string) =>
      within(screen.getByRole('region', { name: 'Repertório' }))
        .getAllByRole('link', { name: song })
        .map((link) => link.getAttribute('href'));

    expect(addressOf('Luz da Manhã')).toEqual([`/play/${events.sundayMass}?itemKey=sm-1`]);
    expect(addressOf('Perdão, Senhor (exemplo)')).toEqual([
      `/play/${events.sundayMass}?itemKey=sm-2`,
    ]);

    // A cópia só está no rascunho: os músicos não a veem, e ela abre na Biblioteca.
    await itemMenu(user, 'Luz da Manhã');
    await user.click(screen.getByRole('button', { name: 'Repetir Luz da Manhã' }));
    expect(addressOf('Luz da Manhã')).toEqual([
      `/play/${events.sundayMass}?itemKey=sm-1`,
      `/songs/${songs.morningLight}`,
    ]);
  });

  it('tells where the title leads, to whoever cannot see the screen', async () => {
    const user = userEvent.setup();
    await renderSunday();
    await waitFor(async () => expect(titles(await list())[0]).toBe('Luz da Manhã'));
    await itemMenu(user, 'Luz da Manhã');
    await user.click(screen.getByRole('button', { name: 'Repetir Luz da Manhã' }));

    const [published, onlyInDraft] = screen.getAllByRole('link', { name: 'Luz da Manhã' });

    expect(published?.title).toBe('Abrir no modo músico');
    expect(onlyInDraft?.title).toBe('Abrir na Biblioteca');
  });

  it('asks before leaving the event with changes that were not saved', async () => {
    const user = userEvent.setup();
    await renderSunday();
    await user.selectOptions(await screen.findByLabelText('Tom de Luz da Manhã'), 'A');

    await user.click(screen.getByRole('link', { name: 'Luz da Manhã' }));

    const dialog = within(
      await screen.findByRole('dialog', { name: 'Sair do evento sem salvar?' }),
    );
    expect(dialog.getByRole('link', { name: 'Sair sem salvar' }).getAttribute('href')).toBe(
      `/play/${events.sundayMass}?itemKey=sm-1`,
    );
    await user.click(dialog.getByRole('button', { name: 'Voltar' }));
    expect(screen.queryByRole('dialog')).toBeNull();

    // "Ver na Biblioteca" também sai da tela.
    await itemMenu(user, 'Luz da Manhã');
    await user.click(screen.getByRole('button', { name: 'Ver na Biblioteca: Luz da Manhã' }));
    expect(
      within(await screen.findByRole('dialog', { name: 'Sair do evento sem salvar?' }))
        .getByRole('link', { name: 'Sair sem salvar' })
        .getAttribute('href'),
    ).toBe(`/songs/${songs.morningLight}`);
    expect(router.push).not.toHaveBeenCalled();
  });

  it('still opens the song in the library, from its menu', async () => {
    const user = userEvent.setup();
    await renderSunday();
    await screen.findByLabelText('Tom de Luz da Manhã');

    await itemMenu(user, 'Luz da Manhã');

    await user.click(screen.getByRole('button', { name: 'Ver na Biblioteca: Luz da Manhã' }));

    expect(router.push).toHaveBeenCalledExactlyOnceWith(`/songs/${songs.morningLight}`);
  });

  it('saves a capo-only edit in the draft', async () => {
    const user = userEvent.setup();
    const { mock } = await renderSunday();
    await list();
    await chooseCapo(user, 'Capotraste de Luz da Manhã', 2);
    await user.click(screen.getByRole('button', { name: 'Salvar rascunho' }));
    expect(await screen.findByText('Rascunho salvo.')).toBeTruthy();
    const state = await mock.client.setlists.get(events.sundayMass);
    expect(state.draft.items[0]).toMatchObject({ eventKey: 'G', capo: 2 });
    expect(state.published?.items[0]?.capo ?? 0).toBe(0);
  });
  it('saves a key change in the draft without changing the publication', async () => {
    const user = userEvent.setup();
    const { mock } = await renderSunday();
    await list();

    await user.selectOptions(await screen.findByLabelText('Tom de Luz da Manhã'), 'A');
    expect(screen.getByText(/Há alterações ainda não salvas\./)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Salvar rascunho' }));

    expect(await screen.findByText('Rascunho salvo.')).toBeTruthy();
    expect(screen.getByText(/Tudo salvo no rascunho\./)).toBeTruthy();
    const state = await mock.client.setlists.get(events.sundayMass);
    expect(state.draft.items[0]?.eventKey).toBe('A');
    expect(state.published?.items[0]?.eventKey).toBe('G');
  });

  it('repeats, moves to another moment, reorders inside the moment and removes', async () => {
    const user = userEvent.setup();
    await renderSunday();
    await screen.findByLabelText('Tom de Luz da Manhã');
    const perdao = 'Perdão, Senhor (exemplo)';

    await itemMenu(user, 'Luz da Manhã');
    await user.click(screen.getByRole('button', { name: 'Repetir Luz da Manhã' }));
    expect(titles(await list()).slice(0, 3)).toEqual(['Luz da Manhã', 'Luz da Manhã', perdao]);

    await itemMenu(user, perdao);
    await user.click(screen.getByRole('button', { name: `Mudar momento de ${perdao}` }));
    const dialog = await screen.findByRole('dialog', { name: `Mudar momento de ${perdao}` });
    await user.selectOptions(within(dialog).getByLabelText('Momento'), 'Entrada');
    await user.click(within(dialog).getByRole('button', { name: 'Mudar momento' }));
    const entrance = await screen.findByRole('list', { name: 'Músicas de Entrada' });
    expect(titles(entrance)).toEqual(['Luz da Manhã', 'Luz da Manhã', perdao]);

    await itemMenu(user, perdao);
    await user.click(screen.getByRole('button', { name: `Subir ${perdao}` }));
    expect(titles(entrance)).toEqual(['Luz da Manhã', perdao, 'Luz da Manhã']);

    await itemMenu(user, perdao);
    await user.click(screen.getByRole('button', { name: `Remover ${perdao}` }));
    expect(titles(await list())).not.toContain(perdao);
  });

  it('only moves a song inside its moment', async () => {
    const user = userEvent.setup();
    await renderSunday();
    await screen.findByLabelText('Tom de Luz da Manhã');

    await itemMenu(user, 'Luz da Manhã');
    expect(screen.getByRole('button', { name: 'Subir Luz da Manhã' })).toHaveProperty(
      'disabled',
      true,
    );
    expect(screen.getByRole('button', { name: 'Descer Luz da Manhã' })).toHaveProperty(
      'disabled',
      true,
    );
  });

  it('adds a suggested song to an empty moment, explaining the reason', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(
      <SetlistSection eventId={events.nextSundayMass} eventType="mass" date="2026-12-13" />,
    );
    await screen.findByLabelText('Tom de Caminho de Vigília');

    await user.click(screen.getByRole('button', { name: 'Adicionar música em Ofertório' }));
    const dialog = await screen.findByRole('dialog', { name: 'Adicionar música: Ofertório' });
    expect(await within(dialog).findByText(/Indicada para o momento/)).toBeTruthy();
    await user.click(await within(dialog).findByRole('button', { name: 'Escolher Pão e Vinho' }));

    await waitFor(async () =>
      expect(titles(await list())).toEqual(['Caminho de Vigília', 'Pão e Vinho', 'Presença']),
    );
    await user.click(screen.getByRole('button', { name: 'Salvar rascunho' }));
    await screen.findByText('Rascunho salvo.');
    const saved = (await mock.client.setlists.get(events.nextSundayMass)).draft.items[1];
    expect(saved).toMatchObject({ songId: 'song-bread-wine', eventKey: 'E', moment: 'offertory' });
  });

  it('lists catalog results beside suggestions only after the user types', async () => {
    const user = userEvent.setup();
    await renderApp(
      <SetlistSection eventId={events.rehearsal} eventType="mass" date="2026-12-06" />,
    );

    await user.click(await screen.findByRole('button', { name: 'Adicionar música em Entrada' }));
    const dialog = await screen.findByRole('dialog');
    const vigil = { name: 'Escolher Caminho de Vigília' };
    await within(dialog).findByRole('button', vigil);
    expect(within(dialog).getAllByRole('button', vigil)).toHaveLength(1);

    await user.type(within(dialog).getByLabelText('Buscar no catálogo'), 'envio');
    expect(await within(dialog).findByRole('button', { name: 'Escolher Envio' })).toBeTruthy();
  });

  it('lets the coordinator search the catalog manually', async () => {
    const user = userEvent.setup();
    await renderSunday();
    await screen.findByLabelText('Tom de Luz da Manhã');

    await user.click(screen.getByRole('button', { name: 'Adicionar música' }));
    const dialog = await screen.findByRole('dialog', { name: 'Adicionar música' });
    await user.type(within(dialog).getByLabelText('Buscar no catálogo'), 'gratidao');

    await user.click(await within(dialog).findByRole('button', { name: 'Escolher Gratidão' }));

    await waitFor(async () => expect(titles(await list()).at(-1)).toBe('Gratidão'));
  });

  it('publishes a new immutable revision', async () => {
    const user = userEvent.setup();
    const { mock } = await renderSunday();
    await screen.findByLabelText('Tom de Luz da Manhã');

    await user.click(screen.getByRole('button', { name: 'Publicar repertório' }));
    await user.click(
      within(await screen.findByRole('dialog', { name: 'Publicar repertório' })).getByRole(
        'button',
        {
          name: 'Publicar (simulado)',
        },
      ),
    );

    expect(await screen.findByText('Publicado: revisão 2')).toBeTruthy();
    expect(screen.queryByText('Alterações não publicadas')).toBeNull();
    const state = await mock.client.setlists.get(events.sundayMass);
    expect(state.published?.items.find((i) => i.itemKey === 'sm-7')?.eventKey).toBe('E');
  });

  it('reports a conflict when the draft changed elsewhere and reloads', async () => {
    const user = userEvent.setup();
    const { mock } = await renderSunday();
    await user.selectOptions(await screen.findByLabelText('Tom de Luz da Manhã'), 'A');
    await mock.client.setlists.saveDraft(events.sundayMass, { items: [] }, 1);

    await user.click(screen.getByRole('button', { name: 'Salvar rascunho' }));

    expect(await screen.findByText('Os dados mudaram')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Descartar e recarregar' }));
    expect(await screen.findByText('Nenhuma música no repertório')).toBeTruthy();
  });

  it('lets an editor without publish permission save but not publish', async () => {
    await renderSunday(users.carla);
    await screen.findByLabelText('Tom de Luz da Manhã');

    expect(screen.getByRole('button', { name: 'Salvar rascunho' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Publicar repertório' })).toBeNull();
    expect(screen.getByText(/não pode publicar/)).toBeTruthy();
  });

  it('flags withdrawn content', async () => {
    await renderApp(
      <SetlistSection eventId={events.rehearsal} eventType="rehearsal" date="2026-12-03" />,
      {
        setup: async ({ client, controls }) => {
          const { latest } = await client.songs.get(songs.morningLight);
          await client.setlists.saveDraft(
            events.rehearsal,
            {
              items: [
                {
                  itemKey: 'x',
                  songId: songs.morningLight,
                  songVersionId: latest.id,
                  moment: null,
                  momentName: null,
                  eventKey: latest.originalKey,
                },
              ],
            },
            1,
          );
          await controls.signInAs(users.carla);
          await client.moderation.takeDown(songs.morningLight, 'Retirada de teste');
          await controls.signInAs(users.ana);
        },
      },
    );

    expect(await screen.findByText('Conteúdo retirado')).toBeTruthy();
  });

  it('keeps a free list for rehearsals', async () => {
    await renderApp(
      <SetlistSection eventId={events.rehearsal} eventType="rehearsal" date="2026-12-03" />,
    );

    expect(await screen.findByText('Nenhuma música no repertório')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Adicionar música em Entrada' })).toBeNull();
  });
});

describe('SetlistSection of a fellowship event (BR30)', () => {
  const fellowship = {
    ministryId: MOCK_IDS.ministries.parish,
    type: 'fellowship',
    title: 'Resenha de exemplo',
    startsAt: '2027-01-08T22:00:00.000Z',
    endDate: null,
    endTime: null,
    timezone: 'America/Sao_Paulo',
    location: 'Salão (fictício)',
  } as const;

  async function openFellowship() {
    let eventId = '';
    const createEvent = async (mock: MockApiClient) => {
      ({ id: eventId } = await mock.client.events.create(fellowship));
    };
    // O ID do evento só existe depois do `setup`; a tela o recebe por uma função.
    function Fellowship() {
      return <SetlistSection eventId={eventId} eventType="fellowship" date="2027-01-08" />;
    }
    const view = await renderApp(<Fellowship />, { setup: createEvent });
    await screen.findByText('Nenhuma música no repertório');
    return view;
  }

  it('offers only the Resenha/Fraternidade songs, and adds one to a free list', async () => {
    const user = userEvent.setup();
    await openFellowship();

    await user.click(screen.getByRole('button', { name: 'Adicionar música' }));
    const dialog = await screen.findByRole('dialog', { name: 'Adicionar música' });
    await user.click(
      await within(dialog).findByRole('button', { name: 'Escolher Roda de Violão de Exemplo' }),
    );

    await waitFor(async () => expect(titles(await list())).toEqual(['Roda de Violão de Exemplo']));
  });

  it('does not find a song of the Mass, even by its title', async () => {
    const user = userEvent.setup();
    await openFellowship();

    await user.click(screen.getByRole('button', { name: 'Adicionar música' }));
    const dialog = await screen.findByRole('dialog', { name: 'Adicionar música' });
    await user.type(within(dialog).getByLabelText('Buscar no catálogo'), 'gratidao');

    expect(await within(dialog).findByText('Nenhuma música encontrada.')).toBeTruthy();
    expect(within(dialog).queryByRole('button', { name: 'Escolher Gratidão' })).toBeNull();
  });

  it('keeps offering every song in the free list of a rehearsal', async () => {
    const user = userEvent.setup();
    await renderApp(
      <SetlistSection eventId={events.rehearsal} eventType="rehearsal" date="2026-12-03" />,
    );
    await screen.findByText('Nenhuma música no repertório');

    await user.click(screen.getByRole('button', { name: 'Adicionar música' }));
    const dialog = await screen.findByRole('dialog', { name: 'Adicionar música' });
    await user.type(within(dialog).getByLabelText('Buscar no catálogo'), 'gratidao');

    expect(await within(dialog).findByRole('button', { name: 'Escolher Gratidão' })).toBeTruthy();
  });
});

describe('SetlistSection for musicians', () => {
  it('shows only the published revision without editing controls', async () => {
    await renderSunday(users.bruno);

    const items = await list();
    await waitFor(() => expect(titles(items)).toHaveLength(8));
    expect(screen.queryByRole('button', { name: 'Salvar rascunho' })).toBeNull();
    expect(screen.queryByLabelText('Tom de Luz da Manhã')).toBeNull();
    expect(screen.queryByText('Alterações não publicadas')).toBeNull();
  });

  it('opens the musician mode of the date the person came from (RF46, BR39)', async () => {
    await renderApp(
      <SetlistSection
        eventId="another-date"
        setlistId={events.sundayMass}
        eventType="mass"
        date="2026-12-13"
      />,
      { userId: users.bruno },
    );

    const song = await screen.findByRole('link', { name: 'Perdão, Senhor (exemplo)' });

    expect(song.getAttribute('href')).toBe(
      `/play/${events.sundayMass}?event=another-date&itemKey=sm-2`,
    );
  });

  it('explains that nothing was published yet', async () => {
    await renderApp(
      <SetlistSection eventId={events.nextSundayMass} eventType="mass" date="2026-12-13" />,
      {
        userId: users.bruno,
      },
    );

    expect(await screen.findByText('Repertório ainda não publicado')).toBeTruthy();
  });
});

describe('SetlistSection export (ADR-045)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    Reflect.deleteProperty(URL, 'createObjectURL');
    Reflect.deleteProperty(URL, 'revokeObjectURL');
  });

  it('downloads the published setlist as a PowerPoint with only the lyrics', async () => {
    const exportFile = vi.fn(async () => new ArrayBuffer(4));
    const blobs: Blob[] = [];
    Object.assign(URL, {
      createObjectURL: (blob: Blob) => (blobs.push(blob), 'blob:setlist'),
      revokeObjectURL: () => {},
    });
    const downloads: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      downloads.push(this.download);
    });
    await renderApp(
      <SetlistSection eventId={events.sundayMass} eventType="mass" date="2026-12-06" />,
      {
        setup: async ({ client }) => {
          client.setlists.exportFile = exportFile;
        },
      },
    );
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Exportar repertório' }));
    await user.click(screen.getByRole('button', { name: 'Exportar revisão publicada' }));
    const dialog = screen.getByRole('dialog', { name: 'Formato do arquivo' });
    expect(within(dialog).getByRole('group', { name: 'PDF' })).toBeTruthy();
    const slides = within(dialog).getByRole('group', { name: 'PowerPoint' });
    await user.click(within(slides).getByRole('button', { name: 'Somente letra' }));

    expect(exportFile).toHaveBeenCalledWith(events.sundayMass, 'pptx', 'published', 'lyrics');
    await waitFor(() =>
      expect(downloads).toEqual([`cecilia-repertorio-${events.sundayMass}-publicado-letra.pptx`]),
    );
    expect(blobs[0]?.type).toBe(
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    );
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('SetlistSection: which sheet of the song the event uses (BR58)', () => {
  const VIGIL = 'Caminho de Vigília';

  it('changes the sheet of an item and keeps the key of the event', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(
      <SetlistSection eventId={events.nextSundayMass} eventType="mass" date="2026-12-13" />,
    );
    await screen.findByLabelText(`Tom de ${VIGIL}`);

    await itemMenu(user, VIGIL);
    await user.click(screen.getByRole('button', { name: `Trocar a versão da cifra de ${VIGIL}` }));
    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByRole('button', { name: 'Completa · Tom D', pressed: true }),
    ).toBeTruthy();
    await user.click(within(dialog).getByRole('button', { name: 'Simplificada · Tom C' }));

    expect(await screen.findByText('Simplificada')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Salvar rascunho' }));
    expect(await screen.findByText('Rascunho salvo.')).toBeTruthy();
    expect((await mock.client.setlists.get(events.nextSundayMass)).draft.items[0]).toMatchObject({
      songVersionId: 'song-vigil-path-simplified',
      eventKey: 'D',
    });
  });

  it('offers no change for a song with a single sheet', async () => {
    const user = userEvent.setup();
    await renderSunday();
    await screen.findByLabelText('Tom de Luz da Manhã');

    await itemMenu(user, 'Luz da Manhã');

    expect(screen.queryByRole('button', { name: /Trocar a versão da cifra/ })).toBeNull();
  });
});
