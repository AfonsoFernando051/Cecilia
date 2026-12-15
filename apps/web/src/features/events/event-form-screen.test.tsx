import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import { fireEvent, screen, waitFor } from '@testing-library/react';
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
