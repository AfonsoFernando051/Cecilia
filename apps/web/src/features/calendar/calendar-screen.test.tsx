import { MOCK_IDS } from '@missa/api-client/mock';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/render-app';
import { CalendarScreen } from './calendar-screen';

async function openDecember() {
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: 'Próximo mês' }));
  await screen.findByRole('heading', { level: 2, name: 'Dezembro de 2026' });
  return user;
}

describe('CalendarScreen', () => {
  it('opens on the current month and marks it as fictitious data', async () => {
    await renderApp(<CalendarScreen />);

    expect(await screen.findByRole('heading', { level: 2, name: 'Novembro de 2026' })).toBeTruthy();
    expect(screen.getByText('Calendário fictício')).toBeTruthy();
  });

  it('explains the markers of the grid', async () => {
    await renderApp(<CalendarScreen />);

    expect(await screen.findByText(/o traço indica dia com evento/)).toBeTruthy();
  });

  it('shows the celebration and events of the chosen day', async () => {
    await renderApp(<CalendarScreen />);
    const user = await openDecember();

    await user.click(
      await screen.findByRole('button', { name: /^6 de dezembro, Domingo de exemplo/ }),
    );

    expect(screen.getByText('Domingo de exemplo do Advento II')).toBeTruthy();
    expect(await screen.findByRole('link', { name: /Missa das 10h/ })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Criar evento nesta data' }).getAttribute('href')).toBe(
      '/events/new?date=2026-12-06',
    );
  });

  it('shows a retreat on each of its days, with the period', async () => {
    await renderApp(<CalendarScreen />, {
      setup: (mock) =>
        mock.client.events.create({
          ministryId: MOCK_IDS.ministries.parish,
          type: 'retreat',
          title: 'Retiro de exemplo',
          startsAt: '2026-12-11T22:00:00.000Z',
          endDate: '2026-12-13',
          endTime: null,
          timezone: 'America/Sao_Paulo',
          location: 'Casa de retiros (fictícia)',
        }),
    });
    const user = await openDecember();

    await user.click(screen.getByRole('button', { name: /^12 de dezembro/ }));

    const link = await screen.findByRole('link', { name: /Retiro de exemplo/ });
    expect(link.textContent).toContain('Sexta-feira, 11 de dezembro a domingo, 13 de dezembro');
  });

  it('says when a day has no liturgical data', async () => {
    await renderApp(<CalendarScreen />);
    const user = await openDecember();

    await user.click(screen.getByRole('button', { name: '1 de dezembro' }));

    expect(screen.getByText(/Sem dados litúrgicos/)).toBeTruthy();
  });

  it('hides event creation without permission', async () => {
    await renderApp(<CalendarScreen />, { userId: MOCK_IDS.users.bruno });
    const user = await openDecember();
    await user.click(screen.getByRole('button', { name: /^6 de dezembro/ }));

    expect(screen.queryByRole('link', { name: 'Criar evento nesta data' })).toBeNull();
  });
});
