import { MOCK_IDS } from '@missa/api-client/mock';
import { addDays } from '@missa/domain';
import { fireEvent, screen } from '@testing-library/react-native';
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

  it('compares the last whole weeks with the ones before, in each chart', async () => {
    await openTwelveWeeks();

    expect(
      await screen.findAllByText('Média de 2,5 por semana nas últimas 4; nas 4 anteriores, 0,5.'),
    ).toHaveLength(6);
    expect(screen.getByText('Registrado desde a semana de 23/11.')).toBeTruthy();
  });

  it('sums up each chart for the screen reader, under the question it answers', async () => {
    await openTwelveWeeks();

    expect(await screen.findByRole('header', { name: 'Os ministérios voltam?' })).toBeTruthy();
    expect(
      screen.getByRole('image', { name: /^Gráfico de Repertórios publicados\. Média de 2,5/ }),
    ).toBeTruthy();
  });

  it('says the week and its count when a bar is touched', async () => {
    await openTwelveWeeks();
    await screen.findByRole('header', { name: 'Chega gente nova?' });

    await fireEvent.press(
      screen.getByTestId('signUps-2026-12-14', { includeHiddenElements: true }),
    );

    expect(screen.getByText('Semana de 14/12: 4')).toBeTruthy();
  });
});
