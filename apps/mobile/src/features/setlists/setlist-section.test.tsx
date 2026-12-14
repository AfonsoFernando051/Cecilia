import { MOCK_IDS } from '@missa/api-client/mock';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { renderApp } from '../../test/render-app';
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

  it('reorders, repeats and removes items', async () => {
    await sunday();
    await ready();
    await screen.findByLabelText('Descer Luz da Manhã');

    await press('Descer Luz da Manhã');
    expect(titles().slice(0, 2)).toEqual(['Perdão, Senhor (exemplo)', 'Luz da Manhã']);
    await press('Repetir Luz da Manhã');
    expect(titles().filter((t) => t === 'Luz da Manhã')).toHaveLength(2);
    await press('Remover Perdão, Senhor (exemplo)');
    expect(titles()).not.toContain('Perdão, Senhor (exemplo)');
  });

  it('adds a suggested song to an empty moment with its original key', async () => {
    const { mock } = await nextSunday();
    await screen.findByText('Caminho de Vigília');

    await fireEvent.press(button('Adicionar em Ofertório'));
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
    await press('Remover Luz da Manhã');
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
    expect(screen.queryByRole('button', { name: 'Adicionar em Entrada' })).toBeNull();
  });
});

describe('SetlistSection for musicians', () => {
  it('shows the published revision without editing controls', async () => {
    await sunday(users.bruno);
    await ready();

    expect(titles()).toHaveLength(8);
    expect(screen.queryByRole('button', { name: 'Salvar rascunho' })).toBeNull();
    expect(screen.queryByLabelText('Remover Luz da Manhã')).toBeNull();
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
