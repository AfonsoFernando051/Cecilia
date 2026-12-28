import { MOCK_IDS } from '@missa/api-client/mock';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router } from '../../test/router-mock';
import { pickDate, pickTime } from '../../test/pickers';
import { renderApp } from '../../test/render-app';
import { signedInMock, weekendMass } from '../../test/weekend-mass';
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
    expect(screen.getByRole('button', { name: 'Data: 06/12/2026' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Horário: 10:00' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Tipo de evento/ })).toBeNull();
    expect(screen.getByText(/O tipo não muda depois de criado/)).toBeTruthy();
  });

  it('saves the changes and goes back to the event', async () => {
    const { mock } = await edit();

    await pickTime('Horário', '11:30');
    await fireEvent.changeText(screen.getByLabelText('Local'), 'Capela');
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar alterações' }));

    await waitFor(() => expect(router.back).toHaveBeenCalled());
    expect(await mock.client.events.get(events.sundayMass)).toMatchObject({
      startsAt: '2026-12-06T14:30:00.000Z',
      endDate: null,
      endTime: null,
      location: 'Capela',
    });
  });

  it('says that the roster will answer again before the date changes (BR59)', async () => {
    await edit();
    await screen.findByLabelText('Título');
    expect(screen.queryByText(/Quem está na escala/)).toBeNull();

    await pickTime('Horário', '11:30');

    expect(
      await screen.findByText(/Quem está na escala vai precisar responder de novo/),
    ).toBeTruthy();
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

    await fireEvent.changeText(await screen.findByLabelText('Título'), '  ');
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar alterações' }));

    expect(screen.getByText('Informe o título.')).toBeTruthy();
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
        endTime: null,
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

  it('says what is shared with the other dates and what is only of this one (BR39)', async () => {
    const mock = await signedInMock();
    const [saturday] = await weekendMass(mock);
    const { unmount } = await renderApp(<EventEditScreen eventId={saturday.id} />, { mock });

    expect(
      await screen.findByText(
        'Este evento tem outras datas. O título vale para todas; data, horário, fuso e local, só para esta.',
      ),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Adicionar outra data' })).toBeNull();
    await unmount();

    await edit();
    await screen.findByLabelText('Título');
    expect(screen.queryByText(/Este evento tem outras datas/)).toBeNull();
  });

  it('tells that the event already has a date at the new time (BR39)', async () => {
    const mock = await signedInMock();
    const [saturday] = await weekendMass(mock);
    await renderApp(<EventEditScreen eventId={saturday.id} />, { mock });
    await pickDate('Data', '2026-12-20');
    await pickTime('Horário', '10:00');

    await fireEvent.press(screen.getByRole('button', { name: 'Salvar alterações' }));

    expect(await screen.findByText('O evento já tem uma data neste dia e horário.')).toBeTruthy();
    expect(router.back).not.toHaveBeenCalled();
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
