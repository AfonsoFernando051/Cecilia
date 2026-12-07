import { MOCK_IDS } from '@missa/api-client/mock';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router } from '../../test/router-mock';
import { renderApp } from '../../test/render-app';
import { EventEditScreen } from './event-edit-screen';

const { events, users } = MOCK_IDS;
const value = async (label: string): Promise<string> =>
  (await screen.findByLabelText(label)).props.value;
const edit = (userId: string = users.ana, eventId: string = events.sundayMass) =>
  renderApp(<EventEditScreen eventId={eventId} />, { userId });

describe('EventEditScreen', () => {
  it('opens the event in its local date and time, without offering a type change', async () => {
    await edit();

    expect(await value('Título')).toBe('Missa das 10h');
    expect(await value('Data (DD/MM/AAAA)')).toBe('06/12/2026');
    expect(await value('Horário (HH:MM)')).toBe('10:00');
    expect(screen.queryByRole('button', { name: /Tipo de evento/ })).toBeNull();
    expect(screen.getByText(/O tipo não muda depois de criado/)).toBeTruthy();
  });

  it('saves the changes and goes back to the event', async () => {
    const { mock } = await edit();

    await fireEvent.changeText(await screen.findByLabelText('Horário (HH:MM)'), '1130');
    await fireEvent.changeText(screen.getByLabelText('Local'), 'Capela');
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar alterações' }));

    await waitFor(() => expect(router.back).toHaveBeenCalled());
    expect(await mock.client.events.get(events.sundayMass)).toMatchObject({
      startsAt: '2026-12-06T14:30:00.000Z',
      endDate: null,
      location: 'Capela',
    });
  });

  it('opens the event page when there is nowhere to go back to', async () => {
    router.canGoBack.mockReturnValueOnce(false);
    await edit();

    await fireEvent.press(await screen.findByRole('button', { name: 'Salvar alterações' }));

    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledWith(`/events/${events.sundayMass}`),
    );
  });

  it('shows field errors without saving', async () => {
    await edit();

    await fireEvent.changeText(await screen.findByLabelText('Data (DD/MM/AAAA)'), '31022026');
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar alterações' }));

    expect(screen.getByText('Informe a data.')).toBeTruthy();
    expect(router.back).not.toHaveBeenCalled();
  });

  it('warns about a change made elsewhere and reloads on request', async () => {
    const { mock } = await edit();
    await fireEvent.changeText(await screen.findByLabelText('Título'), 'Minha versão');
    await mock.client.events.update(
      events.sundayMass,
      {
        title: 'Alterada em outro lugar',
        startsAt: '2026-12-06T13:00:00.000Z',
        endDate: null,
        timezone: 'America/Sao_Paulo',
        location: 'Capela',
      },
      1,
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Salvar alterações' }));
    expect(await screen.findByText('Os dados mudaram')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Recarregar dados' }));

    await waitFor(async () => expect(await value('Título')).toBe('Alterada em outro lugar'));
    expect(screen.queryByText('Os dados mudaram')).toBeNull();
  });

  it('explains that a cancelled event cannot be edited', async () => {
    await edit(users.ana, events.cancelledMass);

    expect(await screen.findByText('Evento cancelado')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Salvar alterações' })).toBeNull();
  });

  it('explains the lack of permission', async () => {
    await edit(users.bruno);

    expect(await screen.findByText('Sem permissão')).toBeTruthy();
  });

  it('offers a retry when the event cannot be loaded', async () => {
    const { mock } = await renderApp(<EventEditScreen eventId={events.sundayMass} />, {
      setup: async (server) => server.controls.set({ offline: true }),
    });
    expect(await screen.findByText('Sem conexão')).toBeTruthy();

    mock.controls.set({ offline: false });
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }));

    expect(await value('Título')).toBe('Missa das 10h');
  });
});
