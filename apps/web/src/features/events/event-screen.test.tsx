import { createMockApiClient, MOCK_IDS } from '@missa/api-client/mock';
import { createInMemoryOfflineStore } from '@missa/sync';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi, type MockInstance } from 'vitest';
import { router } from '../../test/next-navigation';
import { renderApp, TEST_NOW } from '../../test/render-app';
import { publishSongsIn, signedInMock, weekendMass } from '../../test/weekend-mass';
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

describe('EventScreen and duplication (BR61)', () => {
  it('leads to the form of the copy', async () => {
    const user = userEvent.setup();
    await renderApp(<EventScreen eventId={events.sundayMass} />);

    await user.click(await screen.findByRole('button', { name: 'Mais ações do evento' }));
    await user.click(screen.getByRole('button', { name: 'Duplicar evento' }));

    expect(router.push).toHaveBeenLastCalledWith(`/events/new?from=${events.sundayMass}`);
  });

  it('is offered for an event that is over', async () => {
    const user = userEvent.setup();
    await renderApp(<EventScreen eventId={events.sundayMass} />, {
      clock: () => new Date('2027-03-01T12:00:00.000Z'),
    });

    await user.click(await screen.findByRole('button', { name: 'Mais ações do evento' }));
    expect(screen.getByRole('button', { name: 'Duplicar evento' })).toBeTruthy();
  });

  it('copies the setlist of the original into the event just created', async () => {
    const Screen = () => (
      <EventScreen eventId={events.nextSundayMass} sourceEventId={events.sundayMass} />
    );
    await renderApp(<Screen />, {
      setup: async (mock) => {
        const target = await mock.client.setlists.get(events.nextSundayMass);
        await mock.client.setlists.saveDraft(
          events.nextSundayMass,
          { items: [] },
          target.draftVersion,
        );
      },
    });

    expect(await screen.findByLabelText('Tom de Luz da Manhã')).toBeTruthy();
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

  it('offers no download of the repertoire once the event is over', async () => {
    // Dias depois do evento encerrado: a cópia sem internet não tem mais para que servir.
    let now = new Date(TEST_NOW);
    const later = () => now;
    const mock = createMockApiClient({ latencyMs: 0, now: later });
    await mock.controls.signInAs(MOCK_IDS.users.ana);
    now = new Date(Date.parse(TEST_NOW) + 30 * 24 * 60 * 60 * 1000);
    await mock.client.events.finish(events.sundayMass);
    await renderApp(<EventScreen eventId={events.sundayMass} />, { mock, clock: later });
    await screen.findByLabelText('Tom de Luz da Manhã');

    expect(screen.queryByRole('button', { name: /Baixar para tocar sem internet/ })).toBeNull();
    expect(screen.queryByText('Repertório ainda não baixado neste aparelho.')).toBeNull();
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

describe('EventScreen of an event on several dates (BR39)', () => {
  const datesList = () => screen.findByRole('navigation', { name: 'Datas deste evento' });
  const moreActions = async (user: ReturnType<typeof userEvent.setup>, action: string) => {
    await user.click(await screen.findByRole('button', { name: 'Mais ações do evento' }));
    await user.click(screen.getByRole('button', { name: action }));
    return within(await screen.findByRole('dialog', { name: action }));
  };

  it('lists every date, marks the one open and leads to the others', async () => {
    const mock = await signedInMock();
    const [saturday, sunday] = await weekendMass(mock);
    await renderApp(<EventScreen eventId={sunday.id} />, { mock });

    const links = within(await datesList()).getAllByRole('link');

    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      `/events/${saturday.id}`,
      `/events/${sunday.id}`,
    ]);
    expect(links.map((link) => link.getAttribute('aria-current'))).toEqual([null, 'page']);
    expect(links[0]?.textContent).toContain('Sábado, 19 de dezembro');
    expect(links[0]?.textContent).toContain('19:00');
  });

  it('does not list dates of an event that happens once', async () => {
    await renderApp(<EventScreen eventId={events.sundayMass} />);

    await screen.findByRole('list', { name: 'Músicas de Entrada' });
    expect(screen.queryByRole('navigation', { name: 'Datas deste evento' })).toBeNull();
    expect(screen.queryByText(/O repertório é o mesmo em todas as datas/)).toBeNull();
  });

  it('shows the setlist published from another date and says it is shared', async () => {
    const mock = await signedInMock();
    const [saturday, sunday] = await weekendMass(mock);
    await publishSongsIn(mock, saturday);
    const { unmount } = await renderApp(<EventScreen eventId={sunday.id} />, { mock });

    expect(await screen.findByText('Publicado: revisão 1')).toBeTruthy();
    expect(
      await screen.findByText(
        'O repertório é o mesmo em todas as datas deste evento. O que você mudar aqui muda em todas.',
      ),
    ).toBeTruthy();
    expect(
      (await screen.findByRole('link', { name: 'Abrir modo músico' })).getAttribute('href'),
    ).toBe(`/play/${saturday.id}?event=${sunday.id}`);
    unmount();

    // Quem só lê não recebe o aviso de quem edita.
    await mock.controls.signInAs(users.bruno);
    await renderApp(<EventScreen eventId={sunday.id} />, { mock });
    expect(
      await screen.findByText('O repertório é o mesmo em todas as datas deste evento.'),
    ).toBeTruthy();
  });

  it('asks before leaving unsaved changes to the setlist for another date', async () => {
    const user = userEvent.setup();
    const mock = await signedInMock();
    const [saturday, sunday] = await weekendMass(mock);
    await publishSongsIn(mock, saturday);
    await renderApp(<EventScreen eventId={saturday.id} />, { mock });
    const toSunday = () => screen.getByRole('link', { name: /Domingo, 20 de dezembro/ });
    await user.selectOptions(await screen.findByLabelText('Tom de Luz da Manhã'), 'A');

    await user.click(toSunday());
    const dialog = within(
      await screen.findByRole('dialog', { name: 'Trocar de data sem salvar?' }),
    );
    expect(dialog.getByRole('link', { name: 'Trocar sem salvar' }).getAttribute('href')).toBe(
      `/events/${sunday.id}`,
    );
    await user.click(dialog.getByRole('button', { name: 'Voltar' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText(/Há alterações ainda não salvas\./)).toBeTruthy();
  });

  it('knows in one date the copy downloaded in another', async () => {
    const user = userEvent.setup();
    const mock = await signedInMock();
    const [saturday, sunday] = await weekendMass(mock);
    await publishSongsIn(mock, saturday);
    const offlineStore = createInMemoryOfflineStore();
    const { unmount } = await renderApp(<EventScreen eventId={saturday.id} />, {
      mock,
      offlineStore,
    });
    await user.click(await screen.findByRole('button', { name: /^Baixar para tocar/ }));
    await screen.findByText(/Baixado · revisão 1/, undefined, { timeout: 3000 });
    unmount();

    await renderApp(<EventScreen eventId={sunday.id} />, { mock, offlineStore });

    expect(await screen.findByText(/Baixado · revisão 1/)).toBeTruthy();
    expect(await offlineStore.list()).toHaveLength(1);
  });

  it('adds another date, even to an event that happened once', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<EventScreen eventId={events.sundayMass} />);
    const dialog = await moreActions(user, 'Adicionar outra data');
    expect((dialog.getByLabelText('Horário') as HTMLInputElement).value).toBe('10:00');

    await user.click(dialog.getByRole('button', { name: 'Adicionar data' }));
    expect(dialog.getByText('Informe a data.')).toBeTruthy();
    await waitFor(() => expect(document.activeElement).toBe(dialog.getByLabelText('Data')));

    fireEvent.change(dialog.getByLabelText('Data'), { target: { value: '2026-12-27' } });
    await user.click(dialog.getByRole('button', { name: 'Adicionar data' }));

    expect(await screen.findByText('Data adicionada.')).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(within(await datesList()).getAllByRole('link')).toHaveLength(2);
    const added = (await mock.client.events.list(MOCK_IDS.ministries.parish)).find(
      (event) => event.seriesId === events.sundayMass,
    );
    expect(added).toMatchObject({ title: 'Missa das 10h', startsAt: '2026-12-27T13:00:00.000Z' });
  });

  it('keeps the dialog open and tells why a date was refused', async () => {
    const user = userEvent.setup();
    const mock = await signedInMock();
    const [saturday] = await weekendMass(mock);
    await renderApp(<EventScreen eventId={saturday.id} />, { mock });
    const dialog = await moreActions(user, 'Adicionar outra data');

    fireEvent.change(dialog.getByLabelText('Data'), { target: { value: '2026-12-20' } });
    fireEvent.change(dialog.getByLabelText('Horário'), { target: { value: '10:00' } });
    await user.click(dialog.getByRole('button', { name: 'Adicionar data' }));

    expect(await dialog.findByText('O evento já tem uma data neste dia e horário.')).toBeTruthy();
    expect((dialog.getByLabelText('Data') as HTMLInputElement).value).toBe('2026-12-20');
  });

  it('says that cancelling is only for this date and marks it in the others', async () => {
    const user = userEvent.setup();
    const mock = await signedInMock();
    const [saturday, sunday] = await weekendMass(mock);
    await renderApp(<EventScreen eventId={saturday.id} />, { mock });
    await datesList();
    const dialog = await moreActions(user, 'Cancelar evento');

    expect(dialog.getByText(/Só esta data será cancelada.*As outras não mudam\./)).toBeTruthy();
    await user.click(dialog.getByRole('button', { name: 'Confirmar cancelamento' }));

    await waitFor(async () =>
      expect(within(await datesList()).getAllByRole('link')[0]?.textContent).toContain('Cancelado'),
    );
    expect((await mock.client.events.get(sunday.id)).status).toBe('scheduled');
  });

  it('says that the other dates are transferred together', async () => {
    const user = userEvent.setup();
    const mock = await signedInMock();
    const [saturday] = await weekendMass(mock);
    await mock.client.ministries.create({ name: 'Coro de destino' });
    await renderApp(<EventScreen eventId={saturday.id} />, { mock });
    await datesList();

    const dialog = await moreActions(user, 'Transferir evento');

    expect(dialog.getByText(/As outras datas deste evento vão junto\./)).toBeTruthy();
  });

  it('shows the dates to musicians without offering to add one', async () => {
    const mock = await signedInMock();
    const [saturday] = await weekendMass(mock);
    await mock.controls.signInAs(users.bruno);
    await renderApp(<EventScreen eventId={saturday.id} />, { mock });

    expect(within(await datesList()).getAllByRole('link')).toHaveLength(2);
    expect(screen.queryByRole('button', { name: 'Mais ações do evento' })).toBeNull();
  });
});

describe('EventScreen of an occurrence of a repetition (BR42, BR43)', () => {
  /** O servidor simulado marca segunda, 30/11/2026: a primeira sexta é 04/12. */
  async function fridayMasses() {
    const mock = await signedInMock();
    await mock.client.ministries.create({ name: 'Coro de destino' });
    const { recurrence } = await mock.client.recurrences.create({
      ministryId: MOCK_IDS.ministries.parish,
      type: 'mass',
      title: 'Missa de sexta',
      location: 'Igreja matriz (fictícia)',
      timezone: 'America/Sao_Paulo',
      startTime: '17:00',
      rule: {
        startsOn: '2026-12-04',
        pattern: { frequency: 'weekly', interval: 1, weekdays: [5] },
        end: { kind: 'never' },
      },
    });
    const occurrences = (await mock.client.events.list(MOCK_IDS.ministries.parish)).filter(
      (event) => event.recurrenceId === recurrence.id,
    );
    return { mock, recurrence, occurrences };
  }

  it('says how it repeats and offers to change or end the repetition, not other dates', async () => {
    const user = userEvent.setup();
    const { mock, occurrences } = await fridayMasses();
    await renderApp(<EventScreen eventId={occurrences[2]?.id ?? ''} />, { mock });

    expect(await screen.findByText('Toda semana na sexta-feira, às 17:00')).toBeTruthy();
    await user.click(await screen.findByRole('button', { name: 'Mais ações do evento' }));
    expect(screen.getByRole('button', { name: 'Encerrar a repetição' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Adicionar outra data' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Transferir evento' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Mudar a repetição' }));
    expect(router.push).toHaveBeenCalledWith(`/events/${occurrences[2]?.id}/recurrence`);
  });

  it('ends the repetition from the open date after confirmation', async () => {
    const user = userEvent.setup();
    const { mock, recurrence, occurrences } = await fridayMasses();
    await renderApp(<EventScreen eventId={occurrences[2]?.id ?? ''} />, { mock });

    await user.click(await screen.findByRole('button', { name: 'Mais ações do evento' }));
    await user.click(screen.getByRole('button', { name: 'Encerrar a repetição' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Encerrar a repetição?' }));
    expect(dialog.getByText(/As datas a partir de 18 de dezembro saem da agenda/)).toBeTruthy();
    await user.click(dialog.getByRole('button', { name: 'Encerrar a repetição' }));

    await waitFor(() => expect(router.push).toHaveBeenCalledWith('/events'));
    expect((await mock.client.recurrences.get(recurrence.id)).endedAt).not.toBeNull();
    const left = (await mock.client.events.list(MOCK_IDS.ministries.parish)).filter(
      (event) => event.recurrenceId === recurrence.id,
    );
    expect(left.map(({ id }) => id)).toEqual(occurrences.slice(0, 2).map(({ id }) => id));
  });

  it('says that cancelling is only for the open date', async () => {
    const user = userEvent.setup();
    const { mock, occurrences } = await fridayMasses();
    await renderApp(<EventScreen eventId={occurrences[2]?.id ?? ''} />, { mock });

    await user.click(await screen.findByRole('button', { name: 'Mais ações do evento' }));
    await user.click(screen.getByRole('button', { name: 'Cancelar evento' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Cancelar evento' }));

    expect(dialog.getByText(/Só esta data será cancelada/)).toBeTruthy();
  });

  it('hides the changes of the repetition from who does not manage events', async () => {
    const { mock, occurrences } = await fridayMasses();
    await mock.controls.signInAs(users.bruno);
    await renderApp(<EventScreen eventId={occurrences[0]?.id ?? ''} />, { mock });

    expect(await screen.findByText('Toda semana na sexta-feira, às 17:00')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Mais ações do evento' })).toBeNull();
  });
});

describe('EventScreen and the vocal warm-up', () => {
  it('invites to warm up the voice in the hour before the event, and not after it starts', async () => {
    let startsAt = '';
    let now = new Date(TEST_NOW);
    const { unmount } = await renderApp(<EventScreen eventId={events.rehearsal} />, {
      setup: async (mock) => {
        startsAt = (await mock.client.events.get(events.rehearsal)).startsAt;
        now = new Date(Date.parse(startsAt) - 30 * 60_000);
      },
      clock: () => now,
    });

    const suggestion = await screen.findByRole('region', { name: 'Sugestão de aquecimento' });
    expect(within(suggestion).getByText('Começa em 30 min')).toBeTruthy();
    unmount();

    now = new Date(Date.parse(startsAt) + 60_000);
    await renderApp(<EventScreen eventId={events.rehearsal} />, { clock: () => now });
    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByRole('region', { name: 'Sugestão de aquecimento' })).toBeNull();
  });
});
