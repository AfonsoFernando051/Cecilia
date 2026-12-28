import { createMockApiClient, MOCK_IDS } from '@missa/api-client/mock';
import { createInMemoryOfflineStore } from '@missa/sync';
import { fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { AccessibilityInfo, Alert } from 'react-native';
import { pickDate, pickTime } from '../../test/pickers';
import { router } from '../../test/router-mock';
import { renderApp, TEST_NOW } from '../../test/render-app';
import { scrollingContent } from '../../test/scrolling-content';
import { fridayMasses } from '../../test/friday-masses';
import { publishSongsIn, signedInMock, weekendMass } from '../../test/weekend-mass';
import { EventScreen } from './event-screen';

const { events, users } = MOCK_IDS;
const sunday = (userId: string = users.ana) =>
  renderApp(<EventScreen eventId={events.sundayMass} />, { userId });
const hidden = { includeHiddenElements: true };
const MORE = 'Mais ações do evento';

/** Abre "Mais ações do evento" e escolhe uma delas. */
async function chooseAction(name: string) {
  await fireEvent.press(await screen.findByRole('button', { name: MORE }));
  await fireEvent.press(within(screen.getByTestId('action-sheet')).getByRole('button', { name }));
}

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

describe('EventScreen and duplication (BR61)', () => {
  it('leads to the form of the copy', async () => {
    await sunday();
    await chooseAction('Duplicar evento');

    expect(router.push).toHaveBeenLastCalledWith(`/events/new?from=${events.sundayMass}`);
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

    await waitFor(() =>
      expect(screen.getAllByTestId('setlist-title').map((n) => n.props.children)).toContain(
        'Luz da Manhã',
      ),
    );
  });
});

describe('EventScreen', () => {
  it('shows the details and the liturgical day', async () => {
    await sunday();

    expect(await screen.findByRole('header', { name: 'Missa das 10h' })).toBeTruthy();
    expect(screen.getByText('Domingo, 6 de dezembro')).toBeTruthy();
    const details = screen.getByTestId('event-details');
    expect(within(details).getByText('10:00')).toBeTruthy();
    expect(within(details).getByText('Missa')).toBeTruthy();
    expect(within(details).getByText('Igreja matriz (fictícia)')).toBeTruthy();
    expect(await screen.findByText('Domingo de exemplo do Advento II')).toBeTruthy();
  });

  it('draws the date as a calendar page, blank once the event is cancelled', async () => {
    const { unmount } = await sunday();
    await screen.findByTestId('event-details');
    expect(screen.queryByTestId('calendar-page')).toBeNull();
    expect(within(screen.getByTestId('calendar-page', hidden)).getByText('6', hidden)).toBeTruthy();
    await unmount();

    await renderApp(<EventScreen eventId={events.cancelledMass} />);

    expect(await screen.findByText('Cancelado')).toBeTruthy();
    const [sheet] = screen.getByTestId('calendar-page', hidden).children;
    expect(sheet).toHaveStyle({ borderStyle: 'dashed' });
  });

  it('keeps the rarer actions behind the menu, which says when it is open', async () => {
    await sunday();
    const more = await screen.findByRole('button', { name: MORE });

    expect(screen.getByRole('button', { name: 'Editar evento' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Cancelar evento' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Adicionar outra data' })).toBeNull();
    expect(more).toHaveProp('accessibilityState', expect.objectContaining({ expanded: false }));
    await fireEvent.press(more);

    const sheet = screen.getByTestId('action-sheet');
    expect(within(sheet).getByRole('header', { name: MORE })).toBeTruthy();
    expect(
      within(sheet)
        .getAllByRole('button')
        .map((button) => button.props.accessibilityLabel),
    ).toEqual([
      'Compartilhar evento',
      'Adicionar outra data',
      'Duplicar evento',
      'Cancelar evento',
      'Fechar',
    ]);
    expect(screen.getByRole('button', { name: MORE })).toHaveProp(
      'accessibilityState',
      expect.objectContaining({ expanded: true }),
    );
    await fireEvent.press(within(sheet).getByRole('button', { name: 'Fechar' }));
    expect(screen.queryByTestId('action-sheet')).toBeNull();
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

  it('takes the screen reader to the panel chosen in the menu', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent');
    await sunday();

    await chooseAction('Adicionar outra data');

    await waitFor(() => expect(announce).toHaveBeenCalledWith(expect.anything(), 'focus'));
    const [target] = announce.mock.calls.at(-1) ?? [];
    expect((target as { props?: { children?: unknown } }).props?.children).toBe(
      'Adicionar outra data',
    );
    announce.mockRestore();
  });

  it('shows the year of an event from another year', async () => {
    await renderApp(<EventScreen eventId={events.sundayMass} />, {
      clock: () => new Date('2027-03-01T12:00:00.000Z'),
    });

    expect(await screen.findByText('Domingo, 6 de dezembro de 2026')).toBeTruthy();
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
    expect(screen.queryByRole('button', { name: /^Baixar para tocar/ })).toBeNull();
  });

  it('offers no download of the repertoire once the event is over', async () => {
    // Dias depois do evento encerrado: a cópia sem internet não tem mais para que servir.
    let now = new Date(TEST_NOW);
    const clock = () => now;
    const mock = createMockApiClient({ latencyMs: 0, now: clock });
    await mock.controls.signInAs(users.ana);
    now = new Date(Date.parse(TEST_NOW) + 30 * 24 * 60 * 60 * 1000);
    await mock.client.events.finish(events.sundayMass);
    await renderApp(<EventScreen eventId={events.sundayMass} />, { mock, clock });
    expect(await screen.findByText('Missa das 10h')).toBeTruthy();

    expect(screen.queryByText('Repertório ainda não baixado neste aparelho.')).toBeNull();
    expect(screen.queryByRole('button', { name: /^Baixar para tocar/ })).toBeNull();
  });

  it('downloads the publication (simulated), in one line under the header', async () => {
    await sunday();
    expect(await screen.findByText('Repertório ainda não baixado neste aparelho.')).toBeTruthy();

    await fireEvent.press(
      await screen.findByRole('button', { name: 'Baixar para tocar sem internet (simulado)' }),
    );

    expect(await screen.findByText(/Baixado · revisão 1/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Remover download' })).toBeTruthy();
  });

  it('keeps the cloud beside the notice that the setlist is not on this device', async () => {
    await sunday();
    await screen.findByText('Repertório ainda não baixado neste aparelho.');

    // Com a linha quebrando, o aviso descia e a nuvem ficava sozinha em cima (DEM-079).
    expect(screen.getByTestId('download-status')).toHaveStyle({ flexWrap: 'nowrap' });
  });

  it('cancels the event after confirmation', async () => {
    const { mock } = await sunday();

    await chooseAction('Cancelar evento');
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

      expect(await screen.findByText('Em andamento')).toBeTruthy();
      const banner = await screen.findByTestId('finish-banner');
      expect(within(banner).getByText(/^Acontecendo desde 07:00\./)).toBeTruthy();
      expect(within(banner).getByTestId('ribbon', hidden)).toBeTruthy();
      await fireEvent.press(within(banner).getByRole('button', { name: 'Finalizar evento' }));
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
      await unmount();

      await startedMass(users.bruno);
      await screen.findByText('Missa em andamento');
      expect(screen.queryByRole('button', { name: 'Finalizar evento' })).toBeNull();
    });
  });

  it('hides the menu, with the cancellation, from musicians', async () => {
    await sunday(users.bruno);
    await screen.findByTestId('event-details');

    expect(screen.queryByRole('button', { name: MORE })).toBeNull();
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

    await chooseAction('Transferir evento');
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

describe('EventScreen of an event on several dates (BR39)', () => {
  const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
  const SATURDAY = 'Sábado, 19 de dezembro, 19:00, Missa';
  const SUNDAY = 'Domingo, 20 de dezembro, 10:00, Missa';

  it('lists every date, marks the one open and leads to the others', async () => {
    const mock = await signedInMock();
    const [saturday, sunday] = await weekendMass(mock);
    await renderApp(<EventScreen eventId={sunday.id} />, { mock });

    expect(await screen.findByText('Datas deste evento')).toBeTruthy();
    expect(screen.getByRole('button', { name: SUNDAY })).toBeSelected();
    expect(screen.getByRole('button', { name: SATURDAY })).not.toBeSelected();

    await press(SUNDAY);
    expect(router.push).not.toHaveBeenCalled();
    await press(SATURDAY);
    expect(router.push).toHaveBeenCalledWith(`/events/${saturday.id}`);
  });

  it('does not list dates of an event that happens once', async () => {
    await sunday();

    await screen.findByText('Publicado: revisão 1');
    expect(screen.queryByText('Datas deste evento')).toBeNull();
    expect(screen.queryByText(/O repertório é o mesmo em todas as datas/)).toBeNull();
  });

  it('shows and plays the setlist published from another date, and says it is shared', async () => {
    const mock = await signedInMock();
    const [saturday, sunday] = await weekendMass(mock);
    await publishSongsIn(mock, saturday);
    const { unmount } = await renderApp(<EventScreen eventId={sunday.id} />, { mock });

    expect(await screen.findByText('Publicado: revisão 1')).toBeTruthy();
    expect(
      screen.getByText(
        'O repertório é o mesmo em todas as datas deste evento. O que você mudar aqui muda em todas.',
      ),
    ).toBeTruthy();
    await press('Abrir modo músico');
    expect(router.push).toHaveBeenCalledWith(`/play/${saturday.id}`);
    await unmount();

    // Quem só lê não recebe o aviso de quem edita.
    await mock.controls.signInAs(users.bruno);
    await renderApp(<EventScreen eventId={sunday.id} />, { mock });
    expect(
      await screen.findByText('O repertório é o mesmo em todas as datas deste evento.'),
    ).toBeTruthy();
  });

  it('asks before leaving unsaved changes to the setlist for another date', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const mock = await signedInMock();
    const [saturday, sunday] = await weekendMass(mock);
    await publishSongsIn(mock, saturday);
    await renderApp(<EventScreen eventId={saturday.id} />, { mock });
    await fireEvent.press(
      await screen.findByRole('button', { name: 'Mais ações de Luz da Manhã' }),
    );
    await fireEvent.press(
      within(screen.getByTestId('action-sheet')).getByRole('button', {
        name: 'Remover Luz da Manhã',
      }),
    );
    await screen.findByText(/^Há alterações ainda não salvas\./);

    await press(SUNDAY);

    expect(router.push).not.toHaveBeenCalled();
    const [title, , buttons] = alert.mock.calls[0] ?? [];
    expect(title).toBe('Trocar de data sem salvar?');
    expect(buttons?.map(({ text }) => text)).toEqual(['Voltar', 'Trocar sem salvar']);
    buttons?.[1]?.onPress?.();
    expect(router.push).toHaveBeenCalledWith(`/events/${sunday.id}`);
    alert.mockRestore();
  });

  it('knows in one date the copy downloaded in another', async () => {
    const mock = await signedInMock();
    const [saturday, sunday] = await weekendMass(mock);
    await publishSongsIn(mock, saturday);
    const offlineStore = createInMemoryOfflineStore();
    const { unmount } = await renderApp(<EventScreen eventId={saturday.id} />, {
      mock,
      offlineStore,
    });
    await fireEvent.press(await screen.findByRole('button', { name: /^Baixar para tocar/ }));
    await screen.findByText(/Baixado · revisão 1/);
    await unmount();

    await renderApp(<EventScreen eventId={sunday.id} />, { mock, offlineStore });

    expect(await screen.findByText(/Baixado · revisão 1/)).toBeTruthy();
    expect(await offlineStore.list()).toHaveLength(1);
  });

  it('adds another date, even to an event that happened once', async () => {
    const { mock } = await sunday();
    await chooseAction('Adicionar outra data');
    expect(screen.getByRole('button', { name: 'Horário: 10:00' })).toBeTruthy();

    await press('Adicionar data');
    expect(screen.getByText('Informe a data.')).toBeTruthy();

    await pickDate('Data', '2026-12-27');
    await press('Adicionar data');

    expect(await screen.findByText('Data adicionada.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Adicionar data' })).toBeNull();
    expect(
      await screen.findByRole('button', { name: 'Domingo, 27 de dezembro, 10:00, Missa' }),
    ).toBeTruthy();
    const added = (await mock.client.events.list(MOCK_IDS.ministries.parish)).find(
      (event) => event.seriesId === events.sundayMass,
    );
    expect(added).toMatchObject({ title: 'Missa das 10h', startsAt: '2026-12-27T13:00:00.000Z' });
  });

  it('keeps what was filled in and tells why a date was refused', async () => {
    const mock = await signedInMock();
    const [saturday] = await weekendMass(mock);
    await renderApp(<EventScreen eventId={saturday.id} />, { mock });
    await chooseAction('Adicionar outra data');
    await pickDate('Data', '2026-12-20');
    await pickTime('Horário', '10:00');

    await press('Adicionar data');

    expect(await screen.findByText('O evento já tem uma data neste dia e horário.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Data: 20/12/2026' })).toBeTruthy();
  });

  it('says that cancelling is only for this date and marks it in the list', async () => {
    const mock = await signedInMock();
    const [saturday, sunday] = await weekendMass(mock);
    await renderApp(<EventScreen eventId={saturday.id} />, { mock });
    await screen.findByText('Datas deste evento');

    await chooseAction('Cancelar evento');
    expect(screen.getByText(/Só esta data será cancelada.*As outras não mudam\./)).toBeTruthy();
    await press('Confirmar cancelamento');

    expect(await screen.findByRole('button', { name: `${SATURDAY}, Cancelado` })).toBeTruthy();
    expect((await mock.client.events.get(sunday.id)).status).toBe('scheduled');
  });

  it('says that the other dates are transferred together', async () => {
    const mock = await signedInMock();
    const [saturday] = await weekendMass(mock);
    await mock.client.ministries.create({ name: 'Coro de destino' });
    await renderApp(<EventScreen eventId={saturday.id} />, { mock });

    await chooseAction('Transferir evento');

    expect(await screen.findByText('As outras datas deste evento vão junto.')).toBeTruthy();
  });

  it('shows the dates to musicians without offering to add one', async () => {
    const mock = await signedInMock();
    const [saturday] = await weekendMass(mock);
    await mock.controls.signInAs(users.bruno);
    await renderApp(<EventScreen eventId={saturday.id} />, { mock });

    expect(await screen.findByRole('button', { name: SUNDAY })).toBeTruthy();
    expect(screen.queryByRole('button', { name: MORE })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Adicionar outra data' })).toBeNull();
  });
});

describe('EventScreen of an occurrence of a repetition (BR42, BR43)', () => {
  it('says how it repeats and offers to change or end the repetition, not other dates', async () => {
    const { mock, occurrences } = await fridayMasses();
    await renderApp(<EventScreen eventId={occurrences[2]?.id ?? ''} />, { mock });

    expect(await screen.findByText('Toda semana na sexta-feira, às 17:00')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: MORE }));
    expect(
      within(screen.getByTestId('action-sheet'))
        .getAllByRole('button')
        .map((button) => button.props.accessibilityLabel),
    ).toEqual([
      'Compartilhar evento',
      'Mudar a repetição',
      'Encerrar a repetição',
      'Duplicar evento',
      'Cancelar evento',
      'Fechar',
    ]);
    await fireEvent.press(screen.getByRole('button', { name: 'Mudar a repetição' }));
    expect(router.push).toHaveBeenCalledWith(`/events/${occurrences[2]?.id}/recurrence`);
  });

  it('ends the repetition from the open date after confirmation', async () => {
    const { mock, recurrence, occurrences } = await fridayMasses();
    await renderApp(<EventScreen eventId={occurrences[2]?.id ?? ''} />, { mock });

    await chooseAction('Encerrar a repetição');
    expect(screen.getByText(/As datas a partir de 18 de dezembro saem da agenda/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Encerrar a repetição' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/events'));
    expect((await mock.client.recurrences.get(recurrence.id)).endedAt).not.toBeNull();
  });

  it('says that cancelling is only for the open date', async () => {
    const { mock, occurrences } = await fridayMasses();
    await renderApp(<EventScreen eventId={occurrences[2]?.id ?? ''} />, { mock });

    await chooseAction('Cancelar evento');

    expect(screen.getByText(/Só esta data será cancelada/)).toBeTruthy();
  });

  it('hides the changes of the repetition from who does not manage events', async () => {
    const { mock, occurrences } = await fridayMasses();
    await mock.controls.signInAs(users.bruno);
    await renderApp(<EventScreen eventId={occurrences[0]?.id ?? ''} />, { mock });

    expect(await screen.findByText('Toda semana na sexta-feira, às 17:00')).toBeTruthy();
    expect(screen.queryByRole('button', { name: MORE })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Mudar a repetição' })).toBeNull();
  });
});

describe('EventScreen and the vocal warm-up (BR50)', () => {
  it('invites to warm up the voice in the hour before the event, and not after it starts', async () => {
    let startsAt = '';
    let now = new Date();
    const { unmount } = await renderApp(<EventScreen eventId={MOCK_IDS.events.rehearsal} />, {
      setup: async (mock) => {
        startsAt = (await mock.client.events.get(MOCK_IDS.events.rehearsal)).startsAt;
        now = new Date(Date.parse(startsAt) - 30 * 60_000);
      },
      clock: () => now,
    });

    const suggestion = await screen.findByTestId('vocal-suggestion');
    expect(within(suggestion).getByText('Começa em 30 min')).toBeTruthy();
    await unmount();

    now = new Date(Date.parse(startsAt) + 60_000);
    await renderApp(<EventScreen eventId={MOCK_IDS.events.rehearsal} />, { clock: () => now });
    await screen.findAllByRole('header');
    expect(screen.queryByTestId('vocal-suggestion')).toBeNull();
  });
});
