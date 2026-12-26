import { MOCK_IDS } from '@missa/api-client/mock';
import { fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { fakeApi, publishedSetlist } from '../../test/fake-api';
import { renderApp } from '../../test/render-app';
import { router } from '../../test/router-mock';
import { renderRealApp } from '../../test/render-real-app';
import { scrollingContent } from '../../test/scrolling-content';
import { Screen } from '../../ui/screen';
import { SetlistSection } from './setlist-section';

const { events, users, songs } = MOCK_IDS;
const sunday = (userId: string = users.ana) =>
  renderApp(
    <Screen title="Evento">
      <SetlistSection eventId={events.sundayMass} eventType="mass" date="2026-12-06" />
    </Screen>,
    { userId },
  );
const nextSunday = () =>
  renderApp(
    <Screen title="Evento">
      <SetlistSection eventId={events.nextSundayMass} eventType="mass" date="2026-12-13" />
    </Screen>,
  );

const titles = () => screen.getAllByTestId('setlist-title').map((node) => node.props.children);
const press = (label: string) => fireEvent.press(screen.getByLabelText(label));
const button = (name: string) => screen.getByRole('button', { name });
const ready = () => screen.findByText('Luz da Manhã');
const hidden = { includeHiddenElements: true };
const sheet = () => within(screen.getByTestId('action-sheet'));

/** Abre "Mais ações de {música}" (a primeira, se ela se repete) e escolhe uma delas. */
async function chooseFor(song: string, action: string) {
  const [menu] = screen.getAllByRole('button', { name: `Mais ações de ${song}` });
  await fireEvent.press(menu as never);
  await fireEvent.press(sheet().getByRole('button', { name: action }));
}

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
    await fireEvent.press(await screen.findByRole('button', { name: 'Reaproveitar repertório' }));
    const source = await screen.findByRole('button', { name: /Missa das 10h/ });
    expect(screen.queryByText(/Ensaio geral|Missa jovem/)).toBeNull();
    await fireEvent.press(source);
    expect(await ready()).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Salvar rascunho' })).toBeEnabled();
  });

  it('shows the draft in order and flags unpublished changes', async () => {
    await sunday();
    await ready();

    expect(titles()).toHaveLength(8);
    expect(titles()[0]).toBe('Luz da Manhã');
    expect(screen.getByText('Publicado: revisão 1')).toBeTruthy();
    expect(screen.getByText('Alterações não publicadas')).toBeTruthy();
  });

  it('opens a published song in the musician mode of the event, at that song (RF46)', async () => {
    await sunday();
    await ready();

    const song = screen.getByRole('link', { name: /^Perdão, Senhor/ });
    expect(song.props.accessibilityHint).toBe('Abrir no modo músico');
    await fireEvent.press(song);

    expect(router.push).toHaveBeenLastCalledWith(`/play/${events.sundayMass}?itemKey=sm-2`);
  });

  it('opens in the library the song that is only in the draft', async () => {
    await sunday();
    await ready();
    await chooseFor('Luz da Manhã', 'Repetir Luz da Manhã');

    const [, copy] = screen.getAllByRole('link', { name: /^Luz da Manhã/ });
    await fireEvent.press(copy as never);

    expect(router.push).toHaveBeenLastCalledWith(`/songs/${songs.morningLight}`);
  });

  it('still opens a published song in the library, from its menu', async () => {
    await sunday();
    await ready();

    await chooseFor('Luz da Manhã', 'Ver na Biblioteca: Luz da Manhã');

    expect(router.push).toHaveBeenLastCalledWith(`/songs/${songs.morningLight}`);
  });

  it('saves a capo-only edit in the draft', async () => {
    const { mock } = await sunday();
    await ready();
    await press('Capotraste de Luz da Manhã · Sem capotraste');
    await fireEvent.press(screen.getByRole('radio', { name: '2ª casa' }));
    await fireEvent.press(button('Salvar rascunho'));
    expect(await screen.findByText('Rascunho salvo.')).toBeTruthy();
    const state = await mock.client.setlists.get(events.sundayMass);
    expect(state.draft.items[0]).toMatchObject({ eventKey: 'G', capo: 2 });
    expect(state.published?.items[0]?.capo ?? 0).toBe(0);
  });
  it('saves a key change without changing the publication', async () => {
    const { mock } = await sunday();
    await ready();

    await press('Tom de Luz da Manhã: G. Escolher outro tom');
    await fireEvent.press(screen.getByRole('radio', { name: 'A' }));
    await fireEvent.press(button('Salvar rascunho'));

    expect(await screen.findByText('Rascunho salvo.')).toBeTruthy();
    const state = await mock.client.setlists.get(events.sundayMass);
    expect(state.draft.items[0]?.eventKey).toBe('A');
    expect(state.published?.items[0]?.eventKey).toBe('G');
  });

  it('groups the Mass under the moments of the rite, numbered across them', async () => {
    await sunday();
    await ready();

    const entrance = screen.getByTestId('moment-entrance');
    expect(within(entrance).getByRole('header', { name: 'Entrada' })).toBeTruthy();
    expect(within(entrance).getByText('Luz da Manhã')).toBeTruthy();
    expect(within(entrance).getByText('01', hidden)).toBeTruthy();
    expect(within(screen.getByTestId('moment-final')).getByText('08', hidden)).toBeTruthy();
    // O momento com música oferece outra; o vazio oferece a primeira no lugar dela.
    expect(
      within(entrance).getByRole('button', { name: 'Adicionar música em Entrada' }),
    ).toBeTruthy();
    expect(screen.queryByText('Momentos sem música')).toBeNull();
  });

  it('keeps the rarer actions of a song behind its menu', async () => {
    await sunday();
    await ready();

    expect(screen.queryByRole('button', { name: 'Remover Luz da Manhã' })).toBeNull();
    await fireEvent.press(button('Mais ações de Luz da Manhã'));

    expect(sheet().getByRole('header', { name: 'Mais ações de Luz da Manhã' })).toBeTruthy();
    expect(
      sheet()
        .getAllByRole('button')
        .map((item) => [item.props.accessibilityLabel, item.props.accessibilityState?.disabled]),
    ).toEqual([
      ['Subir Luz da Manhã', true],
      ['Descer Luz da Manhã', true],
      ['Repetir Luz da Manhã', false],
      ['Mudar momento de Luz da Manhã', false],
      ['Ver na Biblioteca: Luz da Manhã', false],
      ['Remover Luz da Manhã', false],
      ['Fechar', false],
    ]);
    expect(sheet().getByText('Remover')).toBeTruthy();
  });

  it('repeats, changes the moment, moves within the moment and removes', async () => {
    await sunday();
    await ready();

    await chooseFor('Luz da Manhã', 'Repetir Luz da Manhã');
    expect(titles().filter((t) => t === 'Luz da Manhã')).toHaveLength(2);
    await chooseFor('Perdão, Senhor (exemplo)', 'Mudar momento de Perdão, Senhor (exemplo)');
    await fireEvent.press(screen.getByRole('radio', { name: 'Entrada' }));
    expect(
      within(screen.getByTestId('moment-entrance'))
        .getAllByTestId('setlist-title')
        .map((node) => node.props.children),
    ).toEqual(['Luz da Manhã', 'Luz da Manhã', 'Perdão, Senhor (exemplo)']);
    await chooseFor('Perdão, Senhor (exemplo)', 'Subir Perdão, Senhor (exemplo)');
    expect(titles().slice(0, 3)).toEqual([
      'Luz da Manhã',
      'Perdão, Senhor (exemplo)',
      'Luz da Manhã',
    ]);
    await chooseFor('Perdão, Senhor (exemplo)', 'Remover Perdão, Senhor (exemplo)');
    expect(titles()).not.toContain('Perdão, Senhor (exemplo)');
  });

  it('tells what the musicians see, in a bar pinned under the scrolling content', async () => {
    await sunday();
    await ready();
    const upToDate = 'Tudo salvo no rascunho. Os músicos ainda veem a revisão 1.';

    expect(screen.getByText(upToDate)).toBeTruthy();
    expect(scrollingContent()).not.toContain(upToDate);
    expect(scrollingContent()).not.toContain('Salvar rascunho');
    await chooseFor('Luz da Manhã', 'Remover Luz da Manhã');

    expect(
      screen.getByText('Há alterações ainda não salvas. Os músicos ainda veem a revisão 1.'),
    ).toBeTruthy();
  });

  it('adds a suggested song to an empty moment with its original key', async () => {
    const { mock } = await nextSunday();
    await screen.findByText('Caminho de Vigília');

    await fireEvent.press(button('Adicionar música em Ofertório'));
    expect(await screen.findByText(/Indicada para o momento/)).toBeTruthy();
    await fireEvent.press(await screen.findByLabelText('Escolher Pão e Vinho'));

    await waitFor(() =>
      expect(titles()).toEqual(['Caminho de Vigília', 'Pão e Vinho', 'Presença']),
    );
    await fireEvent.press(button('Salvar rascunho'));
    await screen.findByText('Rascunho salvo.');
    expect((await mock.client.setlists.get(events.nextSundayMass)).draft.items[1]).toMatchObject({
      songId: 'song-bread-wine',
      eventKey: 'E',
      moment: 'offertory',
    });
  });

  it('searches the catalog manually', async () => {
    await sunday();
    await ready();

    await fireEvent.press(button('Adicionar música'));
    await fireEvent.changeText(screen.getByLabelText('Buscar no catálogo'), 'gratidao');
    await fireEvent.press(await screen.findByLabelText('Escolher Gratidão'));

    await waitFor(() => expect(titles().at(-1)).toBe('Gratidão'));
  });

  it('publishes a new revision after confirmation', async () => {
    const { mock } = await sunday();
    await ready();

    await fireEvent.press(button('Publicar repertório'));
    await fireEvent.press(button('Publicar (simulado)'));

    expect(await screen.findByText('Publicado: revisão 2')).toBeTruthy();
    const state = await mock.client.setlists.get(events.sundayMass);
    expect(state.published?.items.find((i) => i.itemKey === 'sm-7')?.eventKey).toBe('E');
  });

  it('reports a conflict and reloads on request', async () => {
    const { mock } = await sunday();
    await ready();
    await chooseFor('Luz da Manhã', 'Remover Luz da Manhã');
    await mock.client.setlists.saveDraft(events.sundayMass, { items: [] }, 1);

    await fireEvent.press(button('Salvar rascunho'));
    expect(await screen.findByText('Os dados mudaram')).toBeTruthy();
    await fireEvent.press(button('Descartar e recarregar'));

    expect(await screen.findByText('Nenhuma música no repertório')).toBeTruthy();
  });

  it('lets an editor without publish permission save but not publish', async () => {
    await sunday(users.carla);
    await ready();

    expect(button('Salvar rascunho')).toBeTruthy();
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
    expect(screen.queryByRole('button', { name: 'Adicionar música em Entrada' })).toBeNull();
  });
});

describe('SetlistSection for musicians', () => {
  it('shows the published revision without editing controls', async () => {
    await sunday(users.bruno);
    await ready();

    expect(titles()).toHaveLength(8);
    expect(
      within(screen.getByTestId('moment-entrance')).getByRole('header', { name: 'Entrada' }),
    ).toBeTruthy();
    expect(within(screen.getByTestId('moment-final')).getByText('08', hidden)).toBeTruthy();
    expect(screen.getByLabelText('Tom G')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Salvar rascunho' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Mais ações de Luz da Manhã' })).toBeNull();
  });

  it('explains that nothing was published yet', async () => {
    await renderApp(
      <SetlistSection eventId={events.nextSundayMass} eventType="mass" date="2026-12-13" />,
      { userId: users.bruno },
    );

    expect(await screen.findByText('Repertório ainda não publicado')).toBeTruthy();
  });
});

describe('SetlistSection of a fellowship event (BR30)', () => {
  async function openFellowship() {
    let eventId = '';
    // O ID do evento só existe depois do `setup`; a tela o recebe por uma função.
    function Fellowship() {
      return (
        <Screen title="Evento">
          <SetlistSection eventId={eventId} eventType="fellowship" date="2027-01-08" />
        </Screen>
      );
    }
    const view = await renderApp(<Fellowship />, {
      setup: async (mock) => {
        ({ id: eventId } = await mock.client.events.create({
          ministryId: MOCK_IDS.ministries.parish,
          type: 'fellowship',
          title: 'Resenha de exemplo',
          startsAt: '2027-01-08T22:00:00.000Z',
          endDate: null,
          endTime: null,
          timezone: 'America/Sao_Paulo',
          location: 'Salão (fictício)',
        }));
      },
    });
    await screen.findByText('Nenhuma música no repertório');
    return view;
  }

  it('offers only the Resenha/Fraternidade songs, and adds one to a free list', async () => {
    await openFellowship();

    await fireEvent.press(button('Adicionar música'));
    await fireEvent.press(await screen.findByLabelText('Escolher Roda de Violão de Exemplo'));

    await waitFor(() => expect(titles()).toEqual(['Roda de Violão de Exemplo']));
  });

  it('does not find a song of the Mass, even by its title', async () => {
    await openFellowship();

    await fireEvent.press(button('Adicionar música'));
    await fireEvent.changeText(screen.getByLabelText('Buscar no catálogo'), 'gratidao');

    expect(await screen.findByText('Nenhuma música encontrada.')).toBeTruthy();
    expect(screen.queryByLabelText('Escolher Gratidão')).toBeNull();
  });
});

describe('SetlistSection export (ADR-045)', () => {
  it('offers one export button: the draft or the publication, then the file and its content', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await renderRealApp(<SetlistSection eventId="e1" eventType="rehearsal" date="2027-01-10" />, {
      send: fakeApi({ 'GET /events/e1/setlist': { status: 200, body: publishedSetlist } }),
    });

    await fireEvent.press(await screen.findByRole('button', { name: 'Exportar repertório' }));
    expect(
      sheet()
        .getAllByRole('button')
        .map((item) => item.props.accessibilityLabel),
    ).toEqual(['Exportar rascunho salvo', 'Exportar revisão publicada', 'Fechar']);
    await fireEvent.press(sheet().getByRole('button', { name: 'Exportar revisão publicada' }));

    // O alerta do Android tem no máximo três botões: primeiro o arquivo, depois o conteúdo.
    const buttons = () => alert.mock.lastCall?.[2] ?? [];
    expect(alert).toHaveBeenLastCalledWith('Formato do arquivo', undefined, expect.any(Array));
    expect(buttons().map(({ text }) => text)).toEqual(['Cancelar', 'PowerPoint', 'PDF']);
    buttons()
      .find(({ text }) => text === 'PDF')
      ?.onPress?.();
    expect(alert).toHaveBeenLastCalledWith('Conteúdo do PDF', undefined, expect.any(Array));
    expect(buttons().map(({ text }) => text)).toEqual(['Cancelar', 'Somente letra', 'Com cifra']);
    alert.mockRestore();
  });
});

describe('SetlistSection: which sheet of the song the event uses (BR58)', () => {
  it('changes the sheet of an item and keeps the key of the event', async () => {
    const VIGIL = 'Caminho de Vigília';
    const { mock } = await nextSunday();
    await screen.findByText(VIGIL);

    await chooseFor(VIGIL, `Trocar a versão da cifra de ${VIGIL}`);
    await fireEvent.press(screen.getByRole('radio', { name: 'Simplificada · Tom C' }));

    expect(await screen.findByText('Simplificada')).toBeTruthy();
    await press('Salvar rascunho');
    await waitFor(async () =>
      expect((await mock.client.setlists.get(events.nextSundayMass)).draft.items[0]).toMatchObject({
        songVersionId: 'song-vigil-path-simplified',
        eventKey: 'D',
      }),
    );
  });
});
