import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import { seriesIdOf } from '@missa/domain';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router } from '../../test/router-mock';
import { pickDate, pickTime } from '../../test/pickers';
import { renderApp } from '../../test/render-app';
import { EventFormScreen } from './event-form-screen';

describe('EventFormScreen with a playlist (BR34)', () => {
  let playlistId = '';
  const WithPlaylist = () => <EventFormScreen playlistId={playlistId} />;
  const prepare = async (mock: MockApiClient) => {
    playlistId = (await mock.client.playlists.create({ name: 'Ensaio de sábado' })).id;
  };

  it('says which playlist the event takes its songs from, and starts as a rehearsal', async () => {
    await renderApp(<WithPlaylist />, { setup: prepare });

    expect(await screen.findByText('Playlist: Ensaio de sábado')).toBeTruthy();
    expect(screen.getByLabelText(/^Tipo de evento.*Ensaio/)).toBeTruthy();
  });

  it('opens the new event carrying the playlist, to be copied into its repertoire', async () => {
    const { mock } = await renderApp(<WithPlaylist />, { setup: prepare });
    await fireEvent.changeText(await screen.findByLabelText('Título'), 'Ensaio com playlist');
    await pickDate('Data', '2026-12-20');
    await fireEvent.changeText(screen.getByLabelText('Local'), 'Salão');

    await fireEvent.press(screen.getByRole('button', { name: 'Criar evento' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalled());
    const created = (await mock.client.events.list(MOCK_IDS.ministries.parish)).find(
      (event) => event.title === 'Ensaio com playlist',
    );
    expect(router.replace).toHaveBeenLastCalledWith(
      `/events/${created?.id}?playlist=${playlistId}`,
    );
  });

  it('shows no playlist line without one', async () => {
    await renderApp(<EventFormScreen />);

    await screen.findByLabelText('Título');
    expect(screen.queryByText(/^Playlist:/)).toBeNull();
  });
});

describe('EventFormScreen', () => {
  it('offers praise and adoration as an event type', async () => {
    await renderApp(<EventFormScreen />);
    await fireEvent.press(await screen.findByLabelText(/^Tipo de evento/));
    expect(screen.getByRole('radio', { name: 'Louvor/adoração' })).toBeTruthy();
  });

  it('creates a mass in the local time zone and opens it', async () => {
    const { mock } = await renderApp(<EventFormScreen />);
    await fireEvent.changeText(await screen.findByLabelText('Título'), 'Missa de teste');
    await pickDate('Data', '2026-12-20');
    await pickTime('Horário', '19:00');
    await fireEvent.changeText(screen.getByLabelText('Local'), 'Igreja');
    expect(await screen.findByText('Domingo de exemplo do Advento IV')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Criar evento' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalled());
    const created = (await mock.client.events.list(MOCK_IDS.ministries.parish)).find(
      (event) => event.title === 'Missa de teste',
    );
    expect(created?.startsAt).toBe('2026-12-20T22:00:00.000Z');
    expect(router.replace).toHaveBeenCalledWith(`/events/${created?.id}`);
  });

  it('previews the liturgical day only while the type is a mass (BR32)', async () => {
    await renderApp(<EventFormScreen />);
    await pickDate('Data', '2026-12-20');
    expect(await screen.findByText('Domingo de exemplo do Advento IV')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText(/^Tipo de evento/));
    await fireEvent.press(screen.getByRole('radio', { name: 'Ensaio' }));

    expect(screen.queryByText('Dia litúrgico')).toBeNull();
    expect(screen.queryByText('Domingo de exemplo do Advento IV')).toBeNull();

    await fireEvent.press(screen.getByLabelText(/^Tipo de evento/));
    await fireEvent.press(screen.getByRole('radio', { name: 'Missa' }));
    expect(screen.getByText('Dia litúrgico')).toBeTruthy();
    expect(await screen.findByText('Domingo de exemplo do Advento IV')).toBeTruthy();
  });

  it('creates a Resenha/Fraternidade event for one day, without an end date', async () => {
    const { mock } = await renderApp(<EventFormScreen />);
    await fireEvent.press(await screen.findByLabelText(/^Tipo de evento/));
    await fireEvent.press(screen.getByRole('radio', { name: 'Resenha/Fraternidade' }));
    expect(screen.queryByLabelText(/^Data de término/)).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Título'), 'Resenha de teste');
    await pickDate('Data', '2026-12-20');
    await pickTime('Horário', '19:00');
    await fireEvent.changeText(screen.getByLabelText('Local'), 'Salão');

    await fireEvent.press(screen.getByRole('button', { name: 'Criar evento' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalled());
    const created = (await mock.client.events.list(MOCK_IDS.ministries.parish)).find(
      (event) => event.title === 'Resenha de teste',
    );
    expect(created).toMatchObject({ type: 'fellowship', endDate: null, endTime: null });
  });

  it('creates a novena event for one day, without an end date (BR41)', async () => {
    const { mock } = await renderApp(<EventFormScreen />);
    await fireEvent.press(await screen.findByLabelText(/^Tipo de evento/));
    await fireEvent.press(screen.getByRole('radio', { name: 'Novena' }));
    expect(screen.queryByLabelText(/^Data de término/)).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Título'), 'Novena de teste');
    await pickDate('Data', '2026-12-20');
    await pickTime('Horário', '19:30');
    await fireEvent.changeText(screen.getByLabelText('Local'), 'Capela');

    await fireEvent.press(screen.getByRole('button', { name: 'Criar evento' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalled());
    const created = (await mock.client.events.list(MOCK_IDS.ministries.parish)).find(
      (event) => event.title === 'Novena de teste',
    );
    expect(created).toMatchObject({ type: 'novena', endDate: null, endTime: null });
  });

  it('creates a retreat with a first and a last day and an end time', async () => {
    const { mock } = await renderApp(<EventFormScreen />);
    await fireEvent.press(await screen.findByLabelText(/^Tipo de evento/));
    await fireEvent.press(screen.getByRole('radio', { name: 'Retiro' }));
    await fireEvent.changeText(screen.getByLabelText('Título'), 'Retiro de teste');
    await pickDate('Data de início', '2026-12-11');
    await fireEvent.changeText(screen.getByLabelText('Local'), 'Casa de retiros');
    await fireEvent.press(screen.getByRole('button', { name: 'Criar evento' }));
    expect(screen.getByText('Informe a data de término.')).toBeTruthy();

    await pickDate('Data de término', '2026-12-13');
    await fireEvent.press(screen.getByRole('button', { name: 'Criar evento' }));
    expect(screen.getByText('Informe o horário de término.')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Horário de término: Escolher' }));
    await fireEvent.press(screen.getByRole('radio', { name: '16 horas' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Usar 16:00' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Criar evento' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalled());
    const created = (await mock.client.events.list(MOCK_IDS.ministries.parish)).find(
      (event) => event.title === 'Retiro de teste',
    );
    expect(created).toMatchObject({ type: 'retreat', endDate: '2026-12-13', endTime: '16:00' });
  });

  it('prefills the date received from the calendar', async () => {
    await renderApp(<EventFormScreen initialDate="2026-12-13" />);

    expect(await screen.findByRole('button', { name: 'Data: 13/12/2026' })).toBeTruthy();
  });

  it('shows field errors without creating anything', async () => {
    await renderApp(<EventFormScreen />);

    await fireEvent.press(await screen.findByRole('button', { name: 'Criar evento' }));

    expect(screen.getByText('Informe o título.')).toBeTruthy();
    expect(screen.getByText('Informe a data.')).toBeTruthy();
    expect(screen.getByText('Informe o local.')).toBeTruthy();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('explains the lack of permission', async () => {
    await renderApp(<EventFormScreen />, { userId: MOCK_IDS.users.bruno });

    expect(await screen.findByText('Sem permissão')).toBeTruthy();
  });
});

describe('EventFormScreen with several dates (BR39)', () => {
  const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
  const datesNamed = async (title: string, mock: MockApiClient) =>
    (await mock.client.events.list(MOCK_IDS.ministries.parish)).filter(
      (event) => event.title === title,
    );

  it('creates the mass of saturday evening and of sunday morning as one event', async () => {
    const { mock } = await renderApp(<EventFormScreen />);
    await fireEvent.changeText(await screen.findByLabelText('Título'), 'Missa do domingo');
    await pickDate('Data', '2026-12-19');
    await pickTime('Horário', '19:00');
    await fireEvent.changeText(screen.getByLabelText('Local'), 'Igreja');

    await press('Adicionar outra data');
    expect(screen.getByRole('button', { name: '2ª data, Horário: 19:00' })).toBeTruthy();
    await pickDate('2ª data, Data', '2026-12-20');
    await pickTime('2ª data, Horário', '10:00');
    await press('Criar evento');

    await waitFor(() => expect(router.replace).toHaveBeenCalled());
    const dates = await datesNamed('Missa do domingo', mock);
    expect(dates.map(({ startsAt }) => startsAt)).toEqual([
      '2026-12-19T22:00:00.000Z',
      '2026-12-20T13:00:00.000Z',
    ]);
    expect(new Set(dates.map(seriesIdOf)).size).toBe(1);
    expect(router.replace).toHaveBeenLastCalledWith(`/events/${dates[0]?.id}`);
  });

  it('asks for the first and the last day of each date of a retreat', async () => {
    const { mock } = await renderApp(<EventFormScreen />);
    await fireEvent.press(await screen.findByLabelText(/^Tipo de evento/));
    await fireEvent.press(screen.getByRole('radio', { name: 'Retiro' }));
    await fireEvent.changeText(screen.getByLabelText('Título'), 'Retiro do ano');
    await pickDate('Data de início', '2027-03-12');
    await pickDate('Data de término', '2027-03-14');
    await pickTime('Horário de término', '16:00');
    await fireEvent.changeText(screen.getByLabelText('Local'), 'Casa de retiros');
    await press('Adicionar outra data');
    await pickDate('2ª data, Data de início', '2027-07-09');
    await press('Criar evento');
    expect(screen.getByText('Informe a data de término.')).toBeTruthy();

    await pickDate('2ª data, Data de término', '2027-07-11');
    await press('Criar evento');

    await waitFor(() => expect(router.replace).toHaveBeenCalled());
    const dates = await datesNamed('Retiro do ano', mock);
    expect(dates.map(({ endDate, endTime }) => [endDate, endTime])).toEqual([
      ['2027-03-14', '16:00'],
      ['2027-07-11', '16:00'],
    ]);
  });

  it('points at a date that repeats another', async () => {
    await renderApp(<EventFormScreen initialDate="2026-12-20" />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Adicionar outra data' }));
    await pickDate('2ª data, Data', '2026-12-20');

    await press('Criar evento');

    expect(screen.getByText('O evento já tem uma data neste dia e horário.')).toBeTruthy();
  });

  it('removes a date from the form', async () => {
    await renderApp(<EventFormScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Adicionar outra data' }));
    await press('Adicionar outra data');
    await pickDate('3ª data, Data', '2026-12-27');

    await press('Remover a 2ª data');

    expect(screen.getByRole('button', { name: '2ª data, Data: 27/12/2026' })).toBeTruthy();
    expect(screen.queryByText('3ª data')).toBeNull();
  });

  it('keeps the error with its date when another one is removed', async () => {
    await renderApp(<EventFormScreen initialDate="2026-12-13" />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Adicionar outra data' }));
    await press('Adicionar outra data');
    await pickDate('3ª data, Data', '2026-12-27');
    await press('Criar evento');
    expect(screen.getByText('Informe a data.')).toBeTruthy();

    await press('Remover a 2ª data');

    expect(screen.getByRole('button', { name: '2ª data, Data: 27/12/2026' })).toBeTruthy();
    expect(screen.queryByText('Informe a data.')).toBeNull();
  });

  it('previews the liturgical day of each date of a mass', async () => {
    await renderApp(<EventFormScreen initialDate="2026-12-06" />);
    expect(await screen.findByText('Domingo de exemplo do Advento II')).toBeTruthy();
    expect(screen.queryByText('6 de dezembro')).toBeNull();

    await press('Adicionar outra data');
    await pickDate('2ª data, Data', '2026-12-20');

    expect(await screen.findByText('Domingo de exemplo do Advento IV')).toBeTruthy();
    expect(screen.getByText('6 de dezembro')).toBeTruthy();
    expect(screen.getByText('20 de dezembro')).toBeTruthy();
  });
});
