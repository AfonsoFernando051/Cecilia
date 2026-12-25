import { MOCK_IDS } from '@missa/api-client/mock';
import { screen } from '@testing-library/react-native';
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

  it('lists the counts of each week, the current one marked as unfinished', async () => {
    await open(MOCK_IDS.users.carla);

    expect(await screen.findByText('21/12, em andamento')).toBeTruthy();
    expect(screen.getByLabelText('Repertórios publicados: 6')).toBeTruthy();
    expect(screen.getByLabelText('Entradas em ministérios: Sem registro')).toBeTruthy();
  });

  it('is closed to who does not administer the platform', async () => {
    await open(MOCK_IDS.users.ana);

    expect(await screen.findByText('Área restrita a administradores')).toBeTruthy();
    expect(screen.queryByText('21/12, em andamento')).toBeNull();
  });
});
