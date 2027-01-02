import { MOCK_IDS } from '@missa/api-client/mock';
import { createInMemoryOfflineStore as mockCreateInMemoryOfflineStore } from '@missa/sync';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { MobileProviders } from '../../providers/mobile-providers';
import { createSqliteOfflineStore } from '../../providers/sqlite-offline-store';
import { fakeApi } from '../../test/fake-api';
import { account, fakeSession } from '../../test/render-real-app';
import { renderApp } from '../../test/render-app';
import { publishSongsIn, signedInMock, weekendMass } from '../../test/weekend-mass';
import { acceptYouthMass } from '../../test/youth-mass-guest';
import { DownloadsScreen } from './downloads-screen';

jest.mock('expo-network', () => ({ addNetworkStateListener: () => ({ remove: jest.fn() }) }));

jest.mock('../../providers/sqlite-offline-store', () => ({
  createSqliteOfflineStore: jest.fn(() => mockCreateInMemoryOfflineStore()),
}));

describe('DownloadsScreen', () => {
  describe('validity of the copy (DEM-006)', () => {
    const download = async () =>
      fireEvent.press(await screen.findByRole('button', { name: 'Baixar repertório (simulado)' }));

    it('shows until when the downloaded copy holds, and renews it before the mass', async () => {
      await renderApp(<DownloadsScreen />);
      await download();
      await screen.findByText(/Baixado · revisão 1/);

      expect(screen.getByText(/Vale até 7 de dezembro às \d{2}:\d{2}/)).toBeTruthy();

      await fireEvent.press(screen.getByRole('button', { name: 'Renovar validade' }));
      expect(await screen.findByRole('progressbar', { name: 'Baixando repertório' })).toBeTruthy();
      await screen.findByText(/Baixado · revisão 1/);
    });

    it('blocks a copy past its validity and offers to renew it', async () => {
      // O relógio do aparelho já passou do prazo que o servidor deu à cópia.
      await renderApp(<DownloadsScreen />, { clock: () => new Date('2026-12-08T00:00:00.000Z') });
      await download();

      expect(await screen.findByText(/Cópia vencida em 7 de dezembro/)).toBeTruthy();
      expect(screen.getByText(/Conecte-se para renovar/)).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Renovar download' })).toBeTruthy();
      expect(screen.queryByText(/Baixado · revisão/)).toBeNull();
      expect(screen.queryByText(/Vale até/)).toBeNull();
    });
  });

  it('lists an event of several dates once, because the copy is one (BR39)', async () => {
    const mock = await signedInMock();
    const [saturday] = await weekendMass(mock);
    await publishSongsIn(mock, saturday);
    await renderApp(<DownloadsScreen />, { mock });

    expect(await screen.findByText('Sábado, 19 de dezembro e mais 1 data')).toBeTruthy();
    expect(screen.getByText('Domingo, 6 de dezembro')).toBeTruthy();
    expect(screen.getAllByText('Ainda não baixado.')).toHaveLength(2);
  });

  it('offers the setlists of the events the person plays as a guest (BR62)', async () => {
    await renderApp(<DownloadsScreen />, {
      userId: MOCK_IDS.users.bruno,
      justSignedIn: true,
      setup: acceptYouthMass,
    });

    expect(await screen.findByText('Como convidado')).toBeTruthy();
    expect(screen.getByText('Missa jovem')).toBeTruthy();
    expect(screen.queryByText('Nada para baixar ainda')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Baixar repertório (simulado)' }));
    expect(await screen.findByText(/Baixado · revisão 1/)).toBeTruthy();
  });

  it('lists published setlists, downloads and removes all', async () => {
    await renderApp(<DownloadsScreen />);
    await fireEvent.press(
      await screen.findByRole('button', { name: 'Baixar repertório (simulado)' }),
    );
    await screen.findByText(/Baixado · revisão 1/);

    await fireEvent.press(screen.getByRole('button', { name: 'Remover todos os downloads' }));

    expect(await screen.findByText('Ainda não baixado.')).toBeTruthy();
    expect(screen.getByText(/somem ao fechar o app/)).toBeTruthy();
  });
});

it('uses the account SQLite store and presents real downloads when enabled', async () => {
  const published = await fakeApi()('/events/e1/setlist/publish', { method: 'POST' });
  const session = fakeSession({ send: fakeApi({ 'GET /events/e1/setlist': published }) });

  await render(
    <MobileProviders mode="real" offlineDownloads session={session}>
      <DownloadsScreen />
    </MobileProviders>,
  );

  expect(await screen.findByRole('button', { name: /^Baixar repertório$/ })).toBeVisible();
  expect(screen.queryByText(/simulado|somem ao fechar/i)).toBeNull();
  expect(createSqliteOfflineStore).toHaveBeenCalledWith(account.id);
});
