import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import { seriesIdOf } from '@missa/domain';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { descriptionOf } from '../../test/field-description';
import { router } from '../../test/next-navigation';
import { renderApp } from '../../test/render-app';
import { EventFormScreen } from './event-form-screen';

const setDate = (value: string) =>
  fireEvent.change(screen.getByLabelText('Data'), { target: { value } });

describe('EventFormScreen with a playlist (BR34)', () => {
  let playlistId = '';
  const WithPlaylist = () => <EventFormScreen playlistId={playlistId} />;
  const prepare = async (mock: MockApiClient) => {
    const created = await mock.client.playlists.create({ name: 'Ensaio de sábado' });
    playlistId = created.id;
  };

  it('says which playlist the event takes its songs from, and starts as a rehearsal', async () => {
    await renderApp(<WithPlaylist />, { setup: prepare });

    expect(await screen.findByText('Playlist: Ensaio de sábado')).toBeTruthy();
    expect((screen.getByLabelText('Tipo de evento') as HTMLSelectElement).value).toBe('rehearsal');
  });

  it('opens the new event carrying the playlist, to be copied into its repertoire', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<WithPlaylist />, { setup: prepare });

    await user.type(await screen.findByLabelText('Título'), 'Ensaio com playlist');
    setDate('2026-12-20');
    await user.type(screen.getByLabelText('Local'), 'Salão');
    await user.click(screen.getByRole('button', { name: 'Criar evento' }));

    await waitFor(() => expect(router.push).toHaveBeenCalled());
    const created = (await mock.client.events.list(MOCK_IDS.ministries.parish)).find(
      (e) => e.title === 'Ensaio com playlist',
    );
    expect(router.push).toHaveBeenLastCalledWith(`/events/${created?.id}?playlist=${playlistId}`);
  });

  it('shows no playlist line without one', async () => {
    await renderApp(<EventFormScreen />);

    await screen.findByLabelText('Tipo de evento');
    expect(screen.queryByText(/^Playlist:/)).toBeNull();
    expect((screen.getByLabelText('Tipo de evento') as HTMLSelectElement).value).toBe('mass');
  });
});

describe('EventFormScreen of a duplicate (BR61)', () => {
  const { events } = MOCK_IDS;

  it('starts with the data of the original and asks only for the date', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<EventFormScreen sourceEventId={events.sundayMass} />);

    expect(await screen.findByRole('heading', { level: 1, name: 'Duplicar evento' })).toBeTruthy();
    expect(screen.getByText('Cópia de: Missa das 10h')).toBeTruthy();
    const field = (name: string) => (screen.getByLabelText(name) as HTMLInputElement).value;
    expect(field('Título')).toBe('Missa das 10h');
    expect(field('Tipo de evento')).toBe('mass');
    expect(field('Horário')).toBe('10:00');
    expect(field('Local')).toBe('Igreja matriz (fictícia)');
    expect(field('Data')).toBe('');

    setDate('2027-01-10');
    await user.click(screen.getByRole('button', { name: 'Criar evento' }));

    await waitFor(() => expect(router.push).toHaveBeenCalled());
    const created = (await mock.client.events.list(MOCK_IDS.ministries.parish)).find(
      ({ startsAt }) => startsAt === '2027-01-10T13:00:00.000Z',
    );
    expect(created?.title).toBe('Missa das 10h');
    expect(router.push).toHaveBeenLastCalledWith(
      `/events/${created?.id}?from=${events.sundayMass}`,
    );
  });

  it('does not carry the setlist to an event of another type', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<EventFormScreen sourceEventId={events.sundayMass} />);

    await user.selectOptions(await screen.findByLabelText('Tipo de evento'), 'Ensaio');
    setDate('2027-01-10');
    await user.click(screen.getByRole('button', { name: 'Criar evento' }));

    await waitFor(() => expect(router.push).toHaveBeenCalled());
    const created = (await mock.client.events.list(MOCK_IDS.ministries.parish)).find(
      ({ startsAt }) => startsAt === '2027-01-10T13:00:00.000Z',
    );
    expect(router.push).toHaveBeenLastCalledWith(`/events/${created?.id}`);
  });

  it('creates the copy in the space of the original, not in the selected one', async () => {
    const user = userEvent.setup();
    let personalId = '';
    let originalId = '';
    const Duplicate = () => <EventFormScreen sourceEventId={originalId} />;
    const { mock } = await renderApp(<Duplicate />, {
      setup: async ({ client }) => {
        const spaces = await client.ministries.listMine();
        personalId = spaces.find(({ ministry }) => ministry.kind === 'personal')?.ministry.id ?? '';
        const original = await client.events.create({
          ministryId: personalId,
          type: 'rehearsal',
          title: 'Ensaio pessoal',
          startsAt: '2026-12-13T13:00:00Z',
          endDate: null,
          endTime: null,
          timezone: 'America/Sao_Paulo',
          location: 'Casa',
        });
        originalId = original.id;
      },
    });

    await screen.findByText('Cópia de: Ensaio pessoal');
    setDate('2027-01-10');
    await user.click(screen.getByRole('button', { name: 'Criar evento' }));

    await waitFor(() => expect(router.push).toHaveBeenCalled());
    const titles = (await mock.client.events.list(personalId)).map(({ title }) => title);
    expect(titles).toEqual(['Ensaio pessoal', 'Ensaio pessoal']);
  });

  it('explains the lack of permission', async () => {
    await renderApp(<EventFormScreen sourceEventId={events.sundayMass} />, {
      userId: MOCK_IDS.users.bruno,
    });

    expect(await screen.findByText('Sem permissão')).toBeTruthy();
    expect(screen.queryByLabelText('Título')).toBeNull();
  });
});

describe('EventFormScreen', () => {
  it('offers praise and adoration as an event type', async () => {
    await renderApp(<EventFormScreen />);
    await userEvent
      .setup()
      .selectOptions(await screen.findByLabelText('Tipo de evento'), 'Louvor/adoração');
  });

  it('creates a mass in the local time zone and opens it', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<EventFormScreen />);

    await user.type(await screen.findByLabelText('Título'), 'Missa de teste');
    setDate('2026-12-20');
    fireEvent.change(screen.getByLabelText('Horário'), { target: { value: '19:00' } });
    await user.type(screen.getByLabelText('Local'), 'Igreja');
    await user.click(screen.getByRole('button', { name: 'Criar evento' }));

    await waitFor(() => expect(router.push).toHaveBeenCalled());
    const created = (await mock.client.events.list(MOCK_IDS.ministries.parish)).find(
      (e) => e.title === 'Missa de teste',
    );
    expect(created?.startsAt).toBe('2026-12-20T22:00:00.000Z');
    expect(router.push).toHaveBeenCalledWith(`/events/${created?.id}`);
  });

  it('creates a Resenha/Fraternidade event for one day, without an end date', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<EventFormScreen />);

    await user.selectOptions(
      await screen.findByLabelText('Tipo de evento'),
      'Resenha/Fraternidade',
    );
    expect(screen.queryByLabelText('Data de término')).toBeNull();
    await user.type(screen.getByLabelText('Título'), 'Resenha de teste');
    setDate('2026-12-20');
    fireEvent.change(screen.getByLabelText('Horário'), { target: { value: '19:00' } });
    await user.type(screen.getByLabelText('Local'), 'Salão');
    await user.click(screen.getByRole('button', { name: 'Criar evento' }));

    await waitFor(() => expect(router.push).toHaveBeenCalled());
    const created = (await mock.client.events.list(MOCK_IDS.ministries.parish)).find(
      (e) => e.title === 'Resenha de teste',
    );
    expect(created).toMatchObject({ type: 'fellowship', endDate: null, endTime: null });
  });

  it('creates a novena event for one day, without an end date (BR41)', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<EventFormScreen />);

    await user.selectOptions(await screen.findByLabelText('Tipo de evento'), 'Novena');
    expect(screen.queryByLabelText('Data de término')).toBeNull();
    await user.type(screen.getByLabelText('Título'), 'Novena de teste');
    setDate('2026-12-20');
    fireEvent.change(screen.getByLabelText('Horário'), { target: { value: '19:30' } });
    await user.type(screen.getByLabelText('Local'), 'Capela');
    await user.click(screen.getByRole('button', { name: 'Criar evento' }));

    await waitFor(() => expect(router.push).toHaveBeenCalled());
    const created = (await mock.client.events.list(MOCK_IDS.ministries.parish)).find(
      (e) => e.title === 'Novena de teste',
    );
    expect(created).toMatchObject({ type: 'novena', endDate: null, endTime: null });
  });

  it('creates a wedding event for one day, without an end date (BR63)', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<EventFormScreen />);

    await user.selectOptions(await screen.findByLabelText('Tipo de evento'), 'Casamento');
    expect(screen.queryByLabelText('Data de término')).toBeNull();
    await user.type(screen.getByLabelText('Título'), 'Casamento de teste');
    setDate('2026-12-20');
    fireEvent.change(screen.getByLabelText('Horário'), { target: { value: '19:30' } });
    await user.type(screen.getByLabelText('Local'), 'Capela');
    await user.click(screen.getByRole('button', { name: 'Criar evento' }));

    await waitFor(() => expect(router.push).toHaveBeenCalled());
    const created = (await mock.client.events.list(MOCK_IDS.ministries.parish)).find(
      (e) => e.title === 'Casamento de teste',
    );
    expect(created).toMatchObject({ type: 'wedding', endDate: null, endTime: null });
  });

  it('creates a retreat with a first and a last day and an end time', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<EventFormScreen />);

    await user.selectOptions(await screen.findByLabelText('Tipo de evento'), 'Retiro');
    await user.type(screen.getByLabelText('Título'), 'Retiro de teste');
    fireEvent.change(screen.getByLabelText('Data de início'), { target: { value: '2026-12-11' } });
    await user.type(screen.getByLabelText('Local'), 'Casa de retiros');
    await user.click(screen.getByRole('button', { name: 'Criar evento' }));
    expect(await screen.findByText('Informe a data de término.')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Data de término'), {
      target: { value: '2026-12-13' },
    });
    await user.click(screen.getByRole('button', { name: 'Criar evento' }));
    expect(await screen.findByText('Informe o horário de término.')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Horário de término'), { target: { value: '16:00' } });
    await user.click(screen.getByRole('button', { name: 'Criar evento' }));

    await waitFor(() => expect(router.push).toHaveBeenCalled());
    const created = (await mock.client.events.list(MOCK_IDS.ministries.parish)).find(
      (e) => e.title === 'Retiro de teste',
    );
    expect(created).toMatchObject({ type: 'retreat', endDate: '2026-12-13', endTime: '16:00' });
  });

  it('previews the mock liturgical day of the chosen date', async () => {
    await renderApp(<EventFormScreen />);
    await screen.findByLabelText('Título');

    setDate('2026-12-06');

    expect(await screen.findByText('Domingo de exemplo do Advento II')).toBeTruthy();
    expect(screen.getByText('Calendário fictício')).toBeTruthy();
  });

  it('previews the liturgical day only while the type is a mass (BR32)', async () => {
    const user = userEvent.setup();
    await renderApp(<EventFormScreen />);
    await screen.findByLabelText('Título');
    setDate('2026-12-06');
    expect(await screen.findByText('Domingo de exemplo do Advento II')).toBeTruthy();

    await user.selectOptions(screen.getByLabelText('Tipo de evento'), 'Ensaio');

    expect(screen.queryByRole('heading', { name: 'Dia litúrgico' })).toBeNull();
    expect(screen.queryByText('Domingo de exemplo do Advento II')).toBeNull();

    await user.selectOptions(screen.getByLabelText('Tipo de evento'), 'Missa');
    expect(screen.getByRole('heading', { name: 'Dia litúrgico' })).toBeTruthy();
    expect(await screen.findByText('Domingo de exemplo do Advento II')).toBeTruthy();
  });

  it('tells the next step of a new retreat without the liturgical day', async () => {
    const user = userEvent.setup();
    await renderApp(<EventFormScreen />);

    await user.selectOptions(await screen.findByLabelText('Tipo de evento'), 'Retiro');

    expect(
      screen.getByText(
        'No próximo passo você cria os momentos do retiro, cada um com quantas músicas quiser.',
      ),
    ).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Dia litúrgico' })).toBeNull();
  });

  it('prefills the date received from the calendar', async () => {
    await renderApp(<EventFormScreen initialDate="2026-12-13" />);

    const date = (await screen.findByLabelText('Data')) as HTMLInputElement;
    expect(date.value).toBe('2026-12-13');
  });

  it('shows field errors and does not create anything', async () => {
    const user = userEvent.setup();
    await renderApp(<EventFormScreen />);

    await user.click(await screen.findByRole('button', { name: 'Criar evento' }));

    expect(screen.getByText('Informe o título.')).toBeTruthy();
    expect(screen.getByText('Informe a data.')).toBeTruthy();
    expect(screen.getByText('Informe o local.')).toBeTruthy();
    expect(router.push).not.toHaveBeenCalled();
  });

  it('focuses the first invalid field and ties each error to its field', async () => {
    const user = userEvent.setup();
    await renderApp(<EventFormScreen />);

    await user.click(await screen.findByRole('button', { name: 'Criar evento' }));

    const title = screen.getByRole('textbox', { name: 'Título' });
    await waitFor(() => expect(document.activeElement).toBe(title));
    for (const [label, error] of [
      ['Título', 'Informe o título.'],
      ['Data', 'Informe a data.'],
      ['Local', 'Informe o local.'],
    ] as const) {
      const field = screen.getByLabelText(label);
      expect(field.getAttribute('aria-invalid')).toBe('true');
      expect(descriptionOf(field)).toContain(error);
    }
  });

  it('explains the lack of permission', async () => {
    await renderApp(<EventFormScreen />, { userId: MOCK_IDS.users.bruno });

    expect(await screen.findByText('Sem permissão')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Criar evento' })).toBeNull();
  });
});

describe('EventFormScreen with several dates (BR39)', () => {
  const group = (name: string) => within(screen.getByRole('group', { name }));
  const change = (field: HTMLElement, value: string) =>
    fireEvent.change(field, { target: { value } });
  const datesNamed = async (title: string, list: MockApiClient['client']['events']['list']) =>
    (await list(MOCK_IDS.ministries.parish)).filter((event) => event.title === title);

  it('creates the mass of saturday evening and of sunday morning as one event', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<EventFormScreen />);
    await user.type(await screen.findByLabelText('Título'), 'Missa do domingo');
    setDate('2026-12-19');
    change(screen.getByLabelText('Horário'), '19:00');
    await user.type(screen.getByLabelText('Local'), 'Igreja');

    await user.click(screen.getByRole('button', { name: 'Adicionar outra data' }));
    expect((group('2ª data').getByLabelText('Horário') as HTMLInputElement).value).toBe('19:00');
    change(group('2ª data').getByLabelText('Data'), '2026-12-20');
    change(group('2ª data').getByLabelText('Horário'), '10:00');
    await user.click(screen.getByRole('button', { name: 'Criar evento' }));

    await waitFor(() => expect(router.push).toHaveBeenCalled());
    const dates = await datesNamed('Missa do domingo', mock.client.events.list);
    expect(dates.map(({ startsAt }) => startsAt)).toEqual([
      '2026-12-19T22:00:00.000Z',
      '2026-12-20T13:00:00.000Z',
    ]);
    expect(new Set(dates.map(seriesIdOf)).size).toBe(1);
    expect(router.push).toHaveBeenLastCalledWith(`/events/${dates[0]?.id}`);
  });

  it('asks for the first and the last day of each date of a retreat', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<EventFormScreen />);
    await user.selectOptions(await screen.findByLabelText('Tipo de evento'), 'Retiro');
    await user.type(screen.getByLabelText('Título'), 'Retiro do ano');
    change(screen.getByLabelText('Data de início'), '2027-03-12');
    change(screen.getByLabelText('Data de término'), '2027-03-14');
    change(screen.getByLabelText('Horário de término'), '16:00');
    await user.type(screen.getByLabelText('Local'), 'Casa de retiros');
    await user.click(screen.getByRole('button', { name: 'Adicionar outra data' }));
    change(group('2ª data').getByLabelText('Data de início'), '2027-07-09');
    await user.click(screen.getByRole('button', { name: 'Criar evento' }));

    const lastDay = group('2ª data').getByLabelText('Data de término');
    expect(descriptionOf(lastDay)).toContain('Informe a data de término.');
    await waitFor(() => expect(document.activeElement).toBe(lastDay));
    expect(router.push).not.toHaveBeenCalled();

    change(lastDay, '2027-07-11');
    await user.click(screen.getByRole('button', { name: 'Criar evento' }));
    await waitFor(() => expect(router.push).toHaveBeenCalled());
    const dates = await datesNamed('Retiro do ano', mock.client.events.list);
    expect(dates.map(({ endDate, endTime }) => [endDate, endTime])).toEqual([
      ['2027-03-14', '16:00'],
      ['2027-07-11', '16:00'],
    ]);
  });

  it('points at a date that repeats another', async () => {
    const user = userEvent.setup();
    await renderApp(<EventFormScreen initialDate="2026-12-20" />);
    await user.click(await screen.findByRole('button', { name: 'Adicionar outra data' }));
    change(group('2ª data').getByLabelText('Data'), '2026-12-20');

    await user.click(screen.getByRole('button', { name: 'Criar evento' }));

    expect(descriptionOf(group('2ª data').getByLabelText('Data'))).toContain(
      'O evento já tem uma data neste dia e horário.',
    );
    expect(screen.getAllByLabelText('Data')[0]?.getAttribute('aria-invalid')).toBeNull();
  });

  it('removes a date and keeps the focus in the form', async () => {
    const user = userEvent.setup();
    await renderApp(<EventFormScreen />);
    const add = await screen.findByRole('button', { name: 'Adicionar outra data' });
    await user.click(add);
    await user.click(add);
    change(group('3ª data').getByLabelText('Data'), '2026-12-27');

    await user.click(screen.getByRole('button', { name: 'Remover a 2ª data' }));

    expect((group('2ª data').getByLabelText('Data') as HTMLInputElement).value).toBe('2026-12-27');
    expect(screen.queryByRole('group', { name: '3ª data' })).toBeNull();
    expect(document.activeElement).toBe(add);
  });

  it('keeps the error with its date when another one is removed', async () => {
    const user = userEvent.setup();
    await renderApp(<EventFormScreen initialDate="2026-12-13" />);
    const add = await screen.findByRole('button', { name: 'Adicionar outra data' });
    await user.click(add);
    await user.click(add);
    change(group('3ª data').getByLabelText('Data'), '2026-12-27');
    await user.click(screen.getByRole('button', { name: 'Criar evento' }));
    expect(group('2ª data').getByText('Informe a data.')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Remover a 2ª data' }));

    expect((group('2ª data').getByLabelText('Data') as HTMLInputElement).value).toBe('2026-12-27');
    expect(screen.queryByText('Informe a data.')).toBeNull();
  });

  it('takes the focus to a date just added', async () => {
    const user = userEvent.setup();
    await renderApp(<EventFormScreen />);

    await user.click(await screen.findByRole('button', { name: 'Adicionar outra data' }));

    expect(document.activeElement).toBe(group('2ª data').getByLabelText('Data'));
  });

  it('previews the liturgical day of each date of a mass', async () => {
    const user = userEvent.setup();
    await renderApp(<EventFormScreen initialDate="2026-12-06" />);
    expect(await screen.findByText('Domingo de exemplo do Advento II')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: '6 de dezembro' })).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Adicionar outra data' }));
    change(group('2ª data').getByLabelText('Data'), '2026-12-20');

    expect(await screen.findByText('Domingo de exemplo do Advento IV')).toBeTruthy();
    expect(screen.getByText('Domingo de exemplo do Advento II')).toBeTruthy();
    expect(
      screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent),
    ).toEqual(['6 de dezembro', '20 de dezembro']);
  });
});

describe('EventFormScreen with a repetition (BR42)', () => {
  const change = (field: HTMLElement, value: string) =>
    fireEvent.change(field, { target: { value } });

  async function fillFridayMass(user: ReturnType<typeof userEvent.setup>) {
    await user.type(await screen.findByLabelText('Título'), 'Missa de sexta');
    // 18/12/2026 é a terceira sexta-feira do mês.
    setDate('2026-12-18');
    change(screen.getByLabelText('Horário'), '17:00');
    await user.type(screen.getByLabelText('Local'), 'Igreja');
  }

  it('creates a mass every friday and opens its first date', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<EventFormScreen />);
    await fillFridayMass(user);

    const repeat = screen.getByLabelText('Repetir');
    expect(
      within(repeat)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual([
      'Não se repete',
      'Toda semana na sexta-feira',
      'Todo mês na terceira sexta-feira',
      'Todo mês no dia 18',
      'Todos os dias',
      'Todo ano em 18 de dezembro',
      'Personalizar…',
    ]);
    await user.selectOptions(repeat, 'Toda semana na sexta-feira');
    expect(screen.queryByRole('button', { name: 'Adicionar outra data' })).toBeNull();
    expect(screen.getByText(/Cada data vira um evento, com repertório próprio/)).toBeDefined();
    await user.click(screen.getByRole('button', { name: 'Criar evento' }));

    await waitFor(() => expect(router.push).toHaveBeenCalled());
    const [recurrence] = await mock.client.recurrences.list(MOCK_IDS.ministries.parish);
    expect(recurrence?.rule.pattern).toEqual({ frequency: 'weekly', interval: 1, weekdays: [5] });
    const first = (await mock.client.events.list(MOCK_IDS.ministries.parish)).find(
      (event) => event.recurrenceId === recurrence?.id,
    );
    expect(first?.startsAt).toBe('2026-12-18T20:00:00.000Z');
    expect(router.push).toHaveBeenCalledWith(`/events/${first?.id}`);
  });

  it('repeats on the days, the interval and the end the person chooses', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<EventFormScreen />);
    await fillFridayMass(user);

    await user.selectOptions(screen.getByLabelText('Repetir'), 'Personalizar…');
    const custom = within(screen.getByRole('group', { name: 'Personalizar…' }));
    change(custom.getByLabelText('Repetir a cada'), '2');
    await user.click(custom.getByRole('checkbox', { name: 'domingo' }));
    await user.click(custom.getByRole('radio', { name: 'Depois de algumas vezes' }));
    change(custom.getByLabelText('Quantas vezes'), '6');
    await user.click(screen.getByRole('button', { name: 'Criar evento' }));

    await waitFor(() => expect(router.push).toHaveBeenCalled());
    const [recurrence] = await mock.client.recurrences.list(MOCK_IDS.ministries.parish);
    expect(recurrence?.rule).toEqual({
      startsOn: '2026-12-18',
      pattern: { frequency: 'weekly', interval: 2, weekdays: [0, 5] },
      end: { kind: 'count', count: 6 },
    });
  });

  it('keeps the monthly choice right when the date changes after it', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<EventFormScreen />);
    await fillFridayMass(user);
    // 27/12/2026 é o quarto domingo do mês e também o último; 20/12, o terceiro.
    setDate('2026-12-27');
    await user.selectOptions(screen.getByLabelText('Repetir'), 'Personalizar…');
    const custom = within(screen.getByRole('group', { name: 'Personalizar…' }));
    await user.selectOptions(custom.getByLabelText('Frequência'), 'mês');
    await user.click(custom.getByRole('radio', { name: 'No último domingo' }));
    setDate('2026-12-20');

    const third = custom.getByRole('radio', { name: 'No terceiro domingo' });
    expect((third as HTMLInputElement).checked).toBe(true);
    await user.click(screen.getByRole('button', { name: 'Criar evento' }));
    await waitFor(() => expect(router.push).toHaveBeenCalled());
    const [recurrence] = await mock.client.recurrences.list(MOCK_IDS.ministries.parish);
    expect(recurrence?.rule.pattern).toEqual({
      frequency: 'monthly-weekday',
      interval: 1,
      monthWeek: 3,
      weekday: 0,
    });
  });

  it('points at what is missing in the custom repetition', async () => {
    const user = userEvent.setup();
    await renderApp(<EventFormScreen />);
    await fillFridayMass(user);

    await user.selectOptions(screen.getByLabelText('Repetir'), 'Personalizar…');
    const custom = within(screen.getByRole('group', { name: 'Personalizar…' }));
    await user.click(custom.getByRole('checkbox', { name: 'sexta-feira' }));
    await user.click(screen.getByRole('button', { name: 'Criar evento' }));

    expect(await custom.findByText('Escolha ao menos um dia.')).toBeDefined();
    expect(router.push).not.toHaveBeenCalled();
  });

  it('does not offer to repeat a retreat nor before the date is chosen', async () => {
    const user = userEvent.setup();
    await renderApp(<EventFormScreen />);

    const repeat = await screen.findByLabelText('Repetir');
    expect(within(repeat).getAllByRole('option')).toHaveLength(1);
    expect(screen.getByText('Escolha a data para ver as opções de repetição.')).toBeDefined();
    await user.selectOptions(screen.getByLabelText('Tipo de evento'), 'Retiro');
    expect(screen.queryByLabelText('Repetir')).toBeNull();
  });
});
