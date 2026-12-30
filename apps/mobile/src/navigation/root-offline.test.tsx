import { ApiError } from '@missa/api-client';
import { createInMemoryOfflineStore } from '@missa/sync';
import { copyOf } from '@missa/sync/testing';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { addNetworkStateListener, NetworkStateType, type NetworkState } from 'expo-network';
import { MobileProviders } from '../providers/mobile-providers';
import { createSecureIdentityStore } from '../providers/secure-identity-store';
import { fakeAndroidBack } from '../test/android-back';
import { account, fakeSession } from '../test/render-real-app';
import { RootNavigator } from './root-navigator';

jest.mock('expo-network', () => ({
  addNetworkStateListener: jest.fn(),
  NetworkStateType: { WIFI: 'WIFI' },
}));

const clients = new Set<QueryClient>();
afterEach(() => {
  clients.forEach((client) => client.clear());
  clients.clear();
});

function App() {
  clients.add(useQueryClient());
  return <RootNavigator />;
}

const unreachable = async () => {
  throw new ApiError('network');
};

it('opens a valid downloaded setlist without a connection and returns to the copies', async () => {
  await createSecureIdentityStore().write(account);
  const store = createInMemoryOfflineStore();
  const valid = copyOf('valid', 1);
  const expired = copyOf('expired', 1);
  await store.stage(valid);
  await store.commit('valid', 1);
  await store.stage({
    ...expired,
    manifest: { ...expired.manifest, validUntil: '2026-12-01T12:00:00.000Z' },
  });
  await store.commit('expired', 1);
  const session = fakeSession({ me: unreachable, send: unreachable });

  await render(
    <MobileProviders
      mode="real"
      session={session}
      clock={() => new Date('2026-12-06T12:00:00.000Z')}
      openOfflineStore={() => store}
    >
      <App />
    </MobileProviders>,
  );

  expect(await screen.findByText('Missa valid')).toBeVisible();
  expect(screen.getByText('Missa expired')).toBeVisible();
  expect(screen.getByText(/Cópia vencida/)).toBeVisible();
  expect(screen.getAllByRole('button', { name: /Abrir modo músico/ })).toHaveLength(1);
  await fireEvent.press(screen.getByRole('button', { name: /Abrir modo músico/ }));
  expect(await screen.findByText('Cópia baixada')).toBeVisible();
  await fireEvent.press(screen.getByRole('button', { name: 'Sair do modo músico' }));
  expect(await screen.findByText('Missa valid')).toBeVisible();
});

it('opens a downloaded playlist without a connection, as a playlist, and returns to the copies (BR36)', async () => {
  await createSecureIdentityStore().write(account);
  const store = createInMemoryOfflineStore();
  const copy = copyOf('pl1', 1);
  await store.stage({ ...copy, manifest: { ...copy.manifest, kind: 'playlist' } });
  await store.commit('pl1', 1);
  const session = fakeSession({ me: unreachable, send: unreachable });

  await render(
    <MobileProviders
      mode="real"
      session={session}
      clock={() => new Date('2026-12-06T12:00:00.000Z')}
      openOfflineStore={() => store}
    >
      <App />
    </MobileProviders>,
  );

  expect(await screen.findByText('Missa pl1')).toBeVisible();
  expect(screen.getByText('Playlist')).toBeVisible();
  await fireEvent.press(screen.getByRole('button', { name: /Abrir modo músico/ }));
  expect(await screen.findByText('Cópia baixada')).toBeVisible();
  expect(screen.getAllByText('Playlist').length).toBeGreaterThan(0);
  await fireEvent.press(screen.getByRole('button', { name: 'Sair do modo músico' }));
  expect(await screen.findByText('Missa pl1')).toBeVisible();
});

it('opens the tuner without a connection, from the copies and from a song, and comes back', async () => {
  await createSecureIdentityStore().write(account);
  const store = createInMemoryOfflineStore();
  const copy = copyOf('valid', 1);
  const [song] = copy.manifest.items;
  if (!song) throw new Error('the copy has a song');
  const second = {
    ...song,
    itemKey: 'k2',
    songTitle: 'Segunda música',
    moment: 'offertory' as const,
  };
  await store.stage({ ...copy, manifest: { ...copy.manifest, items: [song, second] } });
  await store.commit('valid', 1);
  const session = fakeSession({ me: unreachable, send: unreachable });
  await render(
    <MobileProviders
      mode="real"
      session={session}
      clock={() => new Date('2026-12-06T12:00:00.000Z')}
      openOfflineStore={() => store}
    >
      <App />
    </MobileProviders>,
  );
  const tuner = () => screen.findByRole('header', { name: 'Afinador' });
  const back = () => fireEvent.press(screen.getByRole('button', { name: 'Voltar' }));

  await fireEvent.press(await screen.findByRole('button', { name: 'Abrir o afinador' }));
  expect(await tuner()).toBeVisible();
  await back();
  expect(await screen.findByText('Missa valid')).toBeVisible();

  await fireEvent.press(screen.getByRole('button', { name: 'Abrir o metrônomo' }));
  expect(await screen.findByRole('header', { name: 'Metrônomo' })).toBeVisible();
  await back();

  await fireEvent.press(screen.getByRole('button', { name: /Abrir modo músico/ }));
  await fireEvent.press(await screen.findByRole('button', { name: 'Próxima' }));
  expect(await screen.findByText('Segunda música')).toBeVisible();
  await fireEvent.press(screen.getByLabelText('Abrir o afinador'));
  expect(await tuner()).toBeVisible();
  await back();

  expect(await screen.findByText('Segunda música')).toBeVisible();
  expect(screen.getByText('2 de 2')).toBeVisible();
});

it('comes back with the Android button from each screen opened over the copies (DEM-174)', async () => {
  const androidBack = fakeAndroidBack();
  await createSecureIdentityStore().write(account);
  const store = createInMemoryOfflineStore();
  await store.stage(copyOf('valid', 1));
  await store.commit('valid', 1);
  await render(
    <MobileProviders
      mode="real"
      session={fakeSession({ me: unreachable, send: unreachable })}
      clock={() => new Date('2026-12-06T12:00:00.000Z')}
      openOfflineStore={() => store}
    >
      <App />
    </MobileProviders>,
  );
  const open = async (name: string | RegExp) =>
    fireEvent.press(await screen.findByRole('button', { name }));

  await open('Abrir o metrônomo');
  await screen.findByRole('header', { name: 'Metrônomo' });
  expect(await androidBack.press()).toBe(true);
  expect(await screen.findByText('Missa valid')).toBeVisible();

  await open(/Abrir modo músico/);
  await screen.findByText('Cópia baixada');
  await fireEvent.press(screen.getByLabelText('Abrir o afinador'));
  await screen.findByRole('header', { name: 'Afinador' });
  expect(await androidBack.press()).toBe(true);
  expect(await screen.findByText('Cópia baixada')).toBeVisible();
  expect(await androidBack.press()).toBe(true);
  expect(await screen.findByText('Missa valid')).toBeVisible();

  expect(await androidBack.press()).toBe(false);
  androidBack.restore();
});

it('removes a revoked copy when the device reconnects', async () => {
  await createSecureIdentityStore().write(account);
  const store = createInMemoryOfflineStore();
  await store.stage(copyOf('revoked', 1));
  await store.commit('revoked', 1);
  let revoked = false;
  const send = jest.fn(async () => {
    if (revoked) return { status: 403, body: undefined };
    throw new ApiError('network');
  });
  let onNetworkChange: ((state: NetworkState) => void) | undefined;
  const remove = jest.fn();
  jest.mocked(addNetworkStateListener).mockImplementation((listener) => {
    onNetworkChange = listener;
    return { remove };
  });

  const app = await render(
    <MobileProviders
      mode="real"
      offlineDownloads
      session={fakeSession({ me: unreachable, send })}
      clock={() => new Date('2026-12-06T12:00:00.000Z')}
      openOfflineStore={() => store}
    >
      <App />
    </MobileProviders>,
  );

  await screen.findByText('Missa revoked');
  await waitFor(() =>
    expect(send).toHaveBeenCalledWith('/events/revoked/offline-manifest', undefined),
  );
  expect(onNetworkChange).toBeDefined();
  revoked = true;
  await act(async () => {
    onNetworkChange?.({
      type: NetworkStateType.WIFI,
      isConnected: true,
      isInternetReachable: true,
    });
  });

  expect(await screen.findByText(/Seu acesso a "Missa revoked" foi retirado/)).toBeVisible();
  expect(await store.read('revoked')).toBeNull();
  await app.unmount();
  expect(remove).toHaveBeenCalled();
});
