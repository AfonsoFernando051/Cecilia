import { createMockApiClient, MOCK_IDS } from '@missa/api-client/mock';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi, type MockInstance } from 'vitest';
import { renderApp, TEST_NOW } from '../../test/render-app';
import { EventScreen } from './event-screen';

const { events, users } = MOCK_IDS;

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

    const list = await screen.findByRole('list', { name: 'Repertório' });
    await waitFor(() =>
      expect(within(list).getByRole('heading', { name: 'Presença' })).toBeTruthy(),
    );
  });
});

describe('EventScreen', () => {
  it('shows the event details and its liturgical day', async () => {
    await renderApp(<EventScreen eventId={events.sundayMass} />);

    expect(await screen.findByRole('heading', { level: 1, name: 'Missa das 10h' })).toBeTruthy();
    expect(screen.getByText('Domingo, 6 de dezembro')).toBeTruthy();
    expect(screen.getByText(/Igreja matriz/)).toBeTruthy();
    expect(await screen.findByText('Domingo de exemplo do Advento II')).toBeTruthy();
    expect(await screen.findByRole('list', { name: 'Músicas de Entrada' })).toBeTruthy();
    expect(screen.getByRole('list', { name: 'Detalhes do evento' })).toBeTruthy();
    expect(screen.queryByText('Em andamento')).toBeNull();
  });

  it('leaves the liturgical day out of an event that is not a mass (BR32)', async () => {
    let readDay: MockInstance | undefined;
    await renderApp(<EventScreen eventId={events.rehearsal} />, {
      setup: async (mock) => {
        readDay = vi.spyOn(mock.client.liturgy, 'day');
      },
    });

    expect(await screen.findByRole('heading', { level: 1, name: 'Ensaio geral' })).toBeTruthy();
    expect(await screen.findByRole('heading', { level: 2, name: 'Repertório' })).toBeTruthy();
    expect(screen.queryByText(/Cor litúrgica/)).toBeNull();
    expect(screen.queryByText('Sem dados litúrgicos para esta data.')).toBeNull();
    expect(readDay).not.toHaveBeenCalled();
  });

  it('shows the year of an event from another year', async () => {
    await renderApp(<EventScreen eventId={events.sundayMass} />, {
      clock: () => new Date('2027-03-01T12:00:00.000Z'),
    });

    expect(await screen.findByText('Domingo, 6 de dezembro de 2026')).toBeTruthy();
  });

  it('links to musician mode only when there is a publication', async () => {
    await renderApp(<EventScreen eventId={events.sundayMass} />);
    const link = await screen.findByRole('link', { name: 'Abrir modo músico' });
    expect(link.getAttribute('href')).toBe(`/play/${events.sundayMass}`);
  });

  it('does not offer musician mode before publication', async () => {
    await renderApp(<EventScreen eventId={events.nextSundayMass} />);
    await screen.findByLabelText('Tom de Caminho de Vigília');

    expect(screen.queryByRole('link', { name: 'Abrir modo músico' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Baixar para tocar sem internet/ })).toBeNull();
  });

  it('downloads the published revision (simulated) and shows its status', async () => {
    const user = userEvent.setup();
    await renderApp(<EventScreen eventId={events.sundayMass} />);

    expect(await screen.findByText('Repertório ainda não baixado neste aparelho.')).toBeTruthy();
    await user.click(
      screen.getByRole('button', { name: 'Baixar para tocar sem internet (simulado)' }),
    );

    expect(
      await screen.findByText(/Baixado · revisão 1/, undefined, { timeout: 3000 }),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Remover download' })).toBeTruthy();
  });

  it('cancels the event after confirmation', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<EventScreen eventId={events.sundayMass} />);

    await user.click(await screen.findByRole('button', { name: 'Mais ações do evento' }));
    await user.click(screen.getByRole('button', { name: 'Cancelar evento' }));
    const dialog = await screen.findByRole('dialog', { name: 'Cancelar evento' });
    await user.click(within(dialog).getByRole('button', { name: 'Confirmar cancelamento' }));

    expect(await screen.findByText('Cancelado')).toBeTruthy();
    await waitFor(async () =>
      expect((await mock.client.events.get(events.sundayMass)).status).toBe('cancelled'),
    );
    expect(screen.queryByRole('button', { name: 'Mais ações do evento' })).toBeNull();
  });

  describe('finishing', () => {
    /** O servidor simulado marca 30/11/2026 às 12h UTC. */
    async function startedMass() {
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
      return { mock, event };
    }

    it('finishes an event in progress after confirmation', async () => {
      const user = userEvent.setup();
      const { mock, event } = await startedMass();
      await renderApp(<EventScreen eventId={event.id} />, { mock });

      const banner = await screen.findByRole('region', { name: 'Em andamento' });
      expect(
        within(banner).getByText(
          'Acontecendo desde 07:00. Quando acabar, finalize para ele ir para os anteriores.',
        ),
      ).toBeTruthy();
      await user.click(within(banner).getByRole('button', { name: 'Finalizar evento' }));
      const dialog = await screen.findByRole('dialog', { name: 'Finalizar evento' });
      await user.click(within(dialog).getByRole('button', { name: 'Confirmar finalização' }));

      await waitFor(async () =>
        expect((await mock.client.events.get(event.id)).finishedAt).toEqual(expect.any(String)),
      );
      await waitFor(() =>
        expect(screen.queryByRole('button', { name: 'Finalizar evento' })).toBeNull(),
      );
    });

    it('does not offer finishing before the event starts, after cancellation or without permission', async () => {
      const { unmount } = await renderApp(<EventScreen eventId={events.sundayMass} />);
      await screen.findByRole('link', { name: 'Editar evento' });
      expect(screen.queryByRole('button', { name: 'Finalizar evento' })).toBeNull();
      unmount();

      const { mock, event } = await startedMass();
      await renderApp(<EventScreen eventId={event.id} />, { mock, userId: users.bruno });
      await screen.findByRole('heading', { level: 1, name: 'Missa em andamento' });
      expect(screen.getByText('Em andamento')).toBeTruthy();
      expect(screen.queryByRole('button', { name: 'Finalizar evento' })).toBeNull();
    });
  });

  it('hides cancellation from members without permission', async () => {
    await renderApp(<EventScreen eventId={events.sundayMass} />, { userId: users.bruno });

    await screen.findByRole('heading', { level: 1, name: 'Missa das 10h' });
    expect(screen.queryByRole('button', { name: 'Mais ações do evento' })).toBeNull();
  });

  it('refuses events of another ministry', async () => {
    await renderApp(<EventScreen eventId={events.youthMass} />, { userId: users.bruno });

    expect(await screen.findByText('Sem permissão')).toBeTruthy();
  });

  it('shows the ministry that owns the event, not the selected one', async () => {
    await renderApp(<EventScreen eventId={events.youthMass} />);

    await screen.findByRole('heading', { level: 1, name: 'Missa jovem' });
    expect(await screen.findByText('Coral Jovem Exemplo')).toBeTruthy();
  });

  it('offers editing to who can manage a scheduled event', async () => {
    await renderApp(<EventScreen eventId={events.sundayMass} />);

    const link = await screen.findByRole('link', { name: 'Editar evento' });
    expect(link.getAttribute('href')).toBe(`/events/${events.sundayMass}/edit`);
  });

  it('does not offer editing without permission or after cancellation', async () => {
    const { unmount } = await renderApp(<EventScreen eventId={events.sundayMass} />, {
      userId: users.bruno,
    });
    await screen.findByRole('list', { name: 'Músicas de Entrada' });
    expect(screen.queryByRole('link', { name: 'Editar evento' })).toBeNull();
    unmount();

    await renderApp(<EventScreen eventId={events.cancelledMass} />);
    await screen.findByText('Cancelado');
    expect(screen.queryByRole('link', { name: 'Editar evento' })).toBeNull();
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

    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Mais ações do evento' }));
    await user.click(screen.getByRole('button', { name: 'Transferir evento' }));
    const dialog = await screen.findByRole('dialog', { name: 'Transferir evento' });
    const options = within(dialog).getAllByRole('option');
    expect(options.map((option) => option.textContent)).not.toContain('Meu espaço');
    await user.selectOptions(within(dialog).getByLabelText('Destino do evento'), destination.id);
    await user.click(within(dialog).getByRole('button', { name: 'Transferir evento' }));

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
