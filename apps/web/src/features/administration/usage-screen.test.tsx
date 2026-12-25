import { MOCK_IDS } from '@missa/api-client/mock';
import { screen, within } from '@testing-library/react';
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
});
