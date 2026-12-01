import { MOCK_IDS } from '@missa/api-client/mock';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { router } from '../../test/next-navigation';
import { renderApp } from '../../test/render-app';
import { EventFormScreen } from './event-form-screen';

const setDate = (value: string) =>
  fireEvent.change(screen.getByLabelText('Data'), { target: { value } });

describe('EventFormScreen', () => {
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

  it('previews the mock liturgical day of the chosen date', async () => {
    await renderApp(<EventFormScreen />);
    await screen.findByLabelText('Título');

    setDate('2026-12-06');

    expect(await screen.findByText('Domingo de exemplo do Advento II')).toBeTruthy();
    expect(screen.getByText('Calendário fictício')).toBeTruthy();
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

  it('explains the lack of permission', async () => {
    await renderApp(<EventFormScreen />, { userId: MOCK_IDS.users.bruno });

    expect(await screen.findByText('Sem permissão')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Criar evento' })).toBeNull();
  });
});
