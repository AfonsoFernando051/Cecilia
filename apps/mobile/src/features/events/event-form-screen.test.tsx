import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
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
