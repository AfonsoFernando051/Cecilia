import { MOCK_IDS } from '@missa/api-client/mock';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { fridayMasses } from '../../test/friday-masses';
import { renderApp } from '../../test/render-app';
import { acceptYouthMass } from '../../test/youth-mass-guest';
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

  it('marks today and comes back to it from another month', async () => {
    await renderApp(<CalendarScreen />);
    const today = await screen.findByRole('button', { name: /^30 de novembro,.*hoje$/ });
    expect(today.getAttribute('aria-current')).toBe('date');
    // Já no mês de hoje, o atalho não leva a lugar nenhum.
    expect(screen.queryByRole('button', { name: 'Ir para hoje' })).toBeNull();

    const user = await openDecember();
    await user.click(screen.getByRole('button', { name: 'Ir para hoje' }));

    expect(await screen.findByRole('heading', { level: 2, name: 'Novembro de 2026' })).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /^30 de novembro,.*hoje$/ }).getAttribute('aria-pressed'),
    ).toBe('true');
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

  it('foresees the dates of a repetition after the 90 days, without a page of their own', async () => {
    await renderApp(<CalendarScreen />, { setup: (mock) => fridayMasses(mock) });
    const user = userEvent.setup();
    // 90 dias depois de 30/11/2026 é 28/02/2027: as sextas de março ainda não são eventos.
    for (const month of [
      'Dezembro de 2026',
      'Janeiro de 2027',
      'Fevereiro de 2027',
      'Março de 2027',
    ]) {
      await user.click(await screen.findByRole('button', { name: 'Próximo mês' }));
      await screen.findByRole('heading', { level: 2, name: month });
    }

    await user.click(await screen.findByRole('button', { name: /^5 de março.*1 data prevista$/ }));

    const foreseen = within(screen.getByRole('list', { name: 'Datas previstas' }));
    expect(foreseen.getByText('Missa de sexta')).toBeTruthy();
    expect(foreseen.getByText(/17:00/)).toBeTruthy();
    expect(foreseen.getByText('Prevista')).toBeTruthy();
    expect(foreseen.queryByRole('link')).toBeNull();
    expect(screen.getByText('Nenhum evento nesta data.')).toBeTruthy();
  });

  it('shows the events the person plays as a guest, saying who invited (BR62)', async () => {
    await renderApp(<CalendarScreen />, { userId: MOCK_IDS.users.bruno, setup: acceptYouthMass });
    const user = await openDecember();

    await user.click(await screen.findByRole('button', { name: /^12 de dezembro.*1 evento/ }));

    const guest = await screen.findByRole('link', { name: /Missa jovem/ });
    expect(guest.textContent).toContain('A convite de');
    expect(screen.queryByText('Nenhum evento nesta data.')).toBeNull();

    await user.click(screen.getByRole('button', { name: /^6 de dezembro/ }));
    expect((await screen.findByRole('link', { name: /Missa das 10h/ })).textContent).not.toContain(
      'A convite de',
    );
  });
});
