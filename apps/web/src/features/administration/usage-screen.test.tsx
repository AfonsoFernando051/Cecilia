import { MOCK_IDS } from '@missa/api-client/mock';
import { addDays } from '@missa/domain';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/render-app';
import { UsageScreen } from './usage-screen';

const report = {
  accounts: 21,
  ministries: 4,
  regularMinistries: 1,
  weeks: [
    {
      startsOn: '2026-12-21',
      signUps: 3,
      firstEvents: 2,
      eventsCreated: 8,
      setlistsPublished: 6,
      activeMinistries: 5,
      invitationsCreated: 4,
      ministryEntries: 7,
    },
    {
      startsOn: '2026-12-14',
      signUps: 0,
      firstEvents: 0,
      eventsCreated: 0,
      setlistsPublished: 0,
      activeMinistries: 0,
      invitationsCreated: 0,
      ministryEntries: null,
    },
  ],
};

const open = (userId: string) =>
  renderApp(<UsageScreen />, {
    userId,
    setup: async (mock) => {
      if (userId === MOCK_IDS.users.carla) mock.client.admin.usage = async () => report;
    },
  });

/** Doze semanas, com as entradas em ministérios registradas só nas cinco últimas. */
const twelveWeeks = {
  ...report,
  weeks: [9, 4, 3, 2, 1, 2, 0, 0, 0, 1, 1, 1].map((count, index) => ({
    startsOn: addDays('2026-12-21', -7 * index),
    signUps: count,
    firstEvents: count,
    eventsCreated: count,
    setlistsPublished: count,
    activeMinistries: count,
    invitationsCreated: count,
    ministryEntries: index < 5 ? count : null,
  })),
};

const openTwelveWeeks = () =>
  renderApp(<UsageScreen />, {
    userId: MOCK_IDS.users.carla,
    setup: async (mock) => {
      mock.client.admin.usage = async () => twelveWeeks;
    },
  });

describe('UsageScreen (BR57)', () => {
  it('opens with how many ministries made a habit of it', async () => {
    await open(MOCK_IDS.users.carla);

    expect(
      await screen.findByText('1 de 4 ministérios publicou em 3 das últimas 4 semanas.'),
    ).toBeTruthy();
    expect(screen.getByText('21 contas no total.')).toBeTruthy();
  });

  it('lists each week in a table, the current one marked as unfinished', async () => {
    await open(MOCK_IDS.users.carla);

    const table = await screen.findByRole('table', { name: 'Uso por semana' });
    const current = within(table).getByRole('row', { name: /^21\/12, em andamento/ });
    expect(
      within(current)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual(['5', '6', '8', '3', '2', '4', '7']);
  });

  it('says what was not recorded, instead of a zero', async () => {
    await open(MOCK_IDS.users.carla);

    const older = await screen.findByRole('row', { name: /^14\/12/ });
    expect(within(older).getAllByRole('cell').at(-1)?.textContent).toBe('Sem registro');
  });

  it('tells that names and content are not here, and who is left out', async () => {
    await open(MOCK_IDS.users.carla);

    expect(await screen.findByText(/Só totais, sem nomes nem conteúdo/)).toBeTruthy();
  });

  it('is closed to who does not administer the platform', async () => {
    await open(MOCK_IDS.users.ana);

    expect(await screen.findByText('Área restrita a administradores')).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('compares the last whole weeks with the ones before, in each chart', async () => {
    await openTwelveWeeks();

    expect(
      await screen.findAllByText('Média de 2,5 por semana nas últimas 4; nas 4 anteriores, 0,5.'),
    ).toHaveLength(6);
    expect(screen.getByText('Registrado desde a semana de 23/11.')).toBeTruthy();
  });

  it('groups the charts by question, each one summed up for who cannot see it', async () => {
    await openTwelveWeeks();

    const habit = await screen.findByRole('region', { name: 'Os ministérios voltam?' });
    expect(within(habit).getAllByRole('img')).toHaveLength(3);
    expect(
      within(habit).getByRole('img', {
        name: /^Gráfico de Repertórios publicados\. Média de 2,5 por semana/,
      }),
    ).toBeTruthy();
  });

  it('says the week and its count under the pointer, and goes back to the average', async () => {
    const user = userEvent.setup();
    await openTwelveWeeks();
    const chart = await screen.findByRole('figure', { name: 'Contas novas' });
    const bar = within(chart).getByTestId('signUps-2026-12-14');

    await user.hover(bar);
    expect(within(chart).getByText('Semana de 14/12: 4')).toBeTruthy();

    await user.unhover(bar);
    expect(within(chart).queryByText('Semana de 14/12: 4')).toBeNull();
    expect(within(chart).getByText(/^Média de 2,5/)).toBeTruthy();
  });
});
