import { createMockApiClient, MOCK_IDS } from '@missa/api-client/mock';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router } from '../../test/router-mock';
import { renderApp, TEST_NOW } from '../../test/render-app';
import { scrollingContent } from '../../test/scrolling-content';
import { EventScreen } from './event-screen';

const { events, users } = MOCK_IDS;
const sunday = (userId: string = users.ana) =>
  renderApp(<EventScreen eventId={events.sundayMass} />, { userId });

describe('EventScreen with a playlist (BR34)', () => {
  it('copies the playlist it was opened with into the empty repertoire of a rehearsal', async () => {
    let playlistId = '';
    const Screen = () => <EventScreen eventId={events.rehearsal} playlistId={playlistId} />;
    await renderApp(<Screen />, {
      setup: async (mock) => {
        const target = await mock.client.setlists.get(events.rehearsal);
        await mock.client.setlists.saveDraft(events.rehearsal, { items: [] }, target.draftVersion);
        const playlist = await mock.client.playlists.create({ name: 'Ensaio de sábado' });
        await mock.client.playlists.save(playlist.id, {
          name: playlist.name,
          songIds: ['song-presence'],
          revision: 1,
        });
        playlistId = playlist.id;
      },
    });

    await waitFor(() =>
      expect(screen.getAllByTestId('setlist-title').map((n) => n.props.children)).toEqual([
        'Presença',
      ]),
    );
  });
});

describe('EventScreen', () => {
  it('shows the details and the liturgical day', async () => {
    await sunday();

    expect(await screen.findByText('Missa das 10h')).toBeTruthy();
    expect(screen.getByText(/Domingo, 6 de dezembro/)).toBeTruthy();
    expect(await screen.findByText('Domingo de exemplo do Advento II')).toBeTruthy();
  });

  it('leaves the liturgical day out of an event that is not a mass (BR32)', async () => {
    let readDay: jest.SpyInstance | undefined;
    await renderApp(<EventScreen eventId={events.rehearsal} />, {
      setup: async (mock) => {
        readDay = jest.spyOn(mock.client.liturgy, 'day');
      },
    });

    expect(await screen.findByText('Ensaio geral')).toBeTruthy();
    expect(await screen.findByText('Salão paroquial (fictício)')).toBeTruthy();
    expect(screen.queryByText(/Cor litúrgica/)).toBeNull();
    expect(screen.queryByText('Sem dados litúrgicos para esta data.')).toBeNull();
    expect(readDay).not.toHaveBeenCalled();
  });

  it('shows the year of an event from another year', async () => {
    await renderApp(<EventScreen eventId={events.sundayMass} />, {
      clock: () => new Date('2027-03-01T12:00:00.000Z'),
    });

    expect(await screen.findByText(/^Domingo, 6 de dezembro de 2026,/)).toBeTruthy();
  });

  it('opens the musician mode when there is a publication', async () => {
    await sunday();

    await fireEvent.press(await screen.findByRole('button', { name: 'Abrir modo músico' }));

    expect(router.push).toHaveBeenCalledWith(`/play/${events.sundayMass}`);
  });

  it('confirms a publication where it stays in sight, outside the scrolling content', async () => {
    await sunday();

    await fireEvent.press(await screen.findByRole('button', { name: 'Publicar repertório' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Publicar (simulado)' }));

    expect(await screen.findByText('Repertório publicado (simulado).')).toBeTruthy();
    expect(scrollingContent()).not.toContain('Repertório publicado (simulado).');
  });

  it('does not offer musician mode or download before publication', async () => {
    await renderApp(<EventScreen eventId={events.nextSundayMass} />);
    await screen.findByText('Caminho de Vigília');

    expect(screen.queryByRole('button', { name: 'Abrir modo músico' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Baixar repertório/ })).toBeNull();
  });

  it('downloads the publication (simulated)', async () => {
    await sunday();

    await fireEvent.press(
      await screen.findByRole('button', { name: 'Baixar repertório (simulado)' }),
    );

    expect(await screen.findByText(/Baixado · revisão 1/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Remover download' })).toBeTruthy();
  });

  it('cancels the event after confirmation', async () => {
    const { mock } = await sunday();

    await fireEvent.press(await screen.findByRole('button', { name: 'Cancelar evento' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar cancelamento' }));

    expect(await screen.findByText('Cancelado')).toBeTruthy();
    await waitFor(async () =>
      expect((await mock.client.events.get(events.sundayMass)).status).toBe('cancelled'),
    );
  });

  describe('finishing', () => {
    /** O servidor simulado marca 30/11/2026 às 12h UTC. */
    async function startedMass(userId: string = users.ana) {
      const mock = createMockApiClient({ latencyMs: 0, now: () => new Date(TEST_NOW) });
      await mock.controls.signInAs(users.ana);
      const event = await mock.client.events.create({
        ministryId: MOCK_IDS.ministries.parish,
        type: 'mass',
        title: 'Missa em andamento',
        startsAt: '2026-11-30T10:00:00.000Z',
        endDate: null,
        endTime: null,
        timezone: 'America/Sao_Paulo',
        location: 'Igreja matriz (fictícia)',
      });
      if (userId !== users.ana) await mock.controls.signInAs(userId);
      await renderApp(<EventScreen eventId={event.id} />, { mock });
      return { mock, event };
    }

    it('finishes an event in progress after confirmation', async () => {
      const { mock, event } = await startedMass();

      await fireEvent.press(await screen.findByRole('button', { name: 'Finalizar evento' }));
      await fireEvent.press(screen.getByRole('button', { name: 'Confirmar finalização' }));

      await waitFor(async () =>
        expect((await mock.client.events.get(event.id)).finishedAt).toEqual(expect.any(String)),
      );
      await waitFor(() =>
        expect(screen.queryByRole('button', { name: 'Finalizar evento' })).toBeNull(),
      );
    });

    it('does not offer finishing before the event starts or to musicians', async () => {
      const { unmount } = await sunday();
      await screen.findByRole('button', { name: 'Editar evento' });
      expect(screen.queryByRole('button', { name: 'Finalizar evento' })).toBeNull();
      unmount();

      await startedMass(users.bruno);
      await screen.findByText('Missa em andamento');
      expect(screen.queryByRole('button', { name: 'Finalizar evento' })).toBeNull();
    });
  });

  it('hides cancellation from musicians', async () => {
    await sunday(users.bruno);
    await screen.findByText('Missa das 10h');

    expect(screen.queryByRole('button', { name: 'Cancelar evento' })).toBeNull();
  });

  it('refuses events of another ministry', async () => {
    await renderApp(<EventScreen eventId={events.youthMass} />, { userId: users.bruno });

    expect(await screen.findByText('Sem permissão')).toBeTruthy();
  });

  it('opens editing for who can manage a scheduled event', async () => {
    await sunday();

    await fireEvent.press(await screen.findByRole('button', { name: 'Editar evento' }));

    expect(router.push).toHaveBeenCalledWith(`/events/${events.sundayMass}/edit`);
  });

  it('does not offer editing to musicians', async () => {
    await sunday(users.bruno);
    await screen.findByText('Missa das 10h');

    expect(screen.queryByRole('button', { name: 'Editar evento' })).toBeNull();
  });

  it('does not offer editing a cancelled event', async () => {
    await renderApp(<EventScreen eventId={events.cancelledMass} />);
    await screen.findByText('Cancelado');

    expect(screen.queryByRole('button', { name: 'Editar evento' })).toBeNull();
  });
});

describe('event transfer', () => {
  it('moves a personal event to a destination the creator can manage', async () => {
    const mock = createMockApiClient({ latencyMs: 0 });
    await mock.controls.signInAs(users.ana);
    const spaces = await mock.client.ministries.listMine();
    const personal = spaces.find(({ ministry }) => ministry.kind === 'personal');
    if (!personal) throw new Error('Missing personal space');
    const destination = await mock.client.ministries.create({ name: 'Coro de destino' });
    const event = await mock.client.events.create({
      ministryId: personal.ministry.id,
      type: 'rehearsal',
      title: 'Ensaio transferível',
      startsAt: '2026-12-13T13:00:00Z',
      endDate: null,
      endTime: null,
      timezone: 'America/Sao_Paulo',
      location: 'Salão de teste',
    });
    await renderApp(<EventScreen eventId={event.id} />, { mock });

    await fireEvent.press(await screen.findByRole('button', { name: 'Transferir evento' }));
    await fireEvent.press(screen.getByLabelText('Destino do evento: —'));
    await fireEvent.press(screen.getByRole('radio', { name: 'Coro de destino' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Transferir evento' }));

    expect(await screen.findByText('Evento transferido.')).toBeTruthy();
    expect(await screen.findByText('Coro de destino')).toBeTruthy();
    expect(await mock.client.events.get(event.id)).toMatchObject({
      id: event.id,
      ministryId: destination.id,
      version: 2,
    });
    expect(await mock.client.events.list(personal.ministry.id)).toEqual([]);
  });
});
