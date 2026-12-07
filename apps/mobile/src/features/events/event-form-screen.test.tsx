import { MOCK_IDS } from '@missa/api-client/mock';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router } from '../../test/router-mock';
import { renderApp } from '../../test/render-app';
import { EventFormScreen } from './event-form-screen';

describe('EventFormScreen', () => {
  it('creates a mass in the local time zone and opens it', async () => {
    const { mock } = await renderApp(<EventFormScreen />);
    await fireEvent.changeText(await screen.findByLabelText('Título'), 'Missa de teste');
    await fireEvent.changeText(screen.getByLabelText('Data (DD/MM/AAAA)'), '20122026');
    await fireEvent.changeText(screen.getByLabelText('Horário (HH:MM)'), '1900');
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

  it('creates a retreat with a first and a last day', async () => {
    const { mock } = await renderApp(<EventFormScreen />);
    await fireEvent.press(await screen.findByLabelText(/^Tipo de evento/));
    await fireEvent.press(screen.getByRole('radio', { name: 'Retiro' }));
    await fireEvent.changeText(screen.getByLabelText('Título'), 'Retiro de teste');
    await fireEvent.changeText(screen.getByLabelText('Data de início (DD/MM/AAAA)'), '11122026');
    await fireEvent.changeText(screen.getByLabelText('Local'), 'Casa de retiros');
    await fireEvent.press(screen.getByRole('button', { name: 'Criar evento' }));
    expect(screen.getByText('Informe a data de término.')).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText('Data de término (DD/MM/AAAA)'), '13122026');
    await fireEvent.press(screen.getByRole('button', { name: 'Criar evento' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalled());
    const created = (await mock.client.events.list(MOCK_IDS.ministries.parish)).find(
      (event) => event.title === 'Retiro de teste',
    );
    expect(created).toMatchObject({ type: 'retreat', endDate: '2026-12-13' });
  });

  it('prefills the date received from the calendar', async () => {
    await renderApp(<EventFormScreen initialDate="2026-12-13" />);

    expect((await screen.findByLabelText('Data (DD/MM/AAAA)')).props.value).toBe('13/12/2026');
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
