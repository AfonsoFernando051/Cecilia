import { ApiError } from '@missa/api-client';
import { useDownloads, useSession, useSignOut } from '@missa/app-core';
import { createInMemoryOfflineStore } from '@missa/sync';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Button, Text } from 'react-native';
import { fakeApi, realVersion } from '../test/fake-api';
import { account, fakeSession } from '../test/render-real-app';
import { items } from '../test/secure-store-mock';
import { MobileProviders } from './mobile-providers';

const clients = new Set<QueryClient>();

afterEach(() => {
  clients.forEach((client) => client.clear());
  clients.clear();
});

function Account() {
  clients.add(useQueryClient());
  const session = useSession();
  const downloads = useDownloads();
  const { signOut } = useSignOut();
  return (
    <>
      <Text>{session.user?.displayName ?? session.status}</Text>
      <Button title="Baixar" onPress={() => void downloads.download('e1')} />
      <Text>{downloads.stateOf('e1').status}</Text>
      <Button title="Sair" onPress={() => void signOut()} />
    </>
  );
}

const unreachable = async () => {
  throw new ApiError('network');
};

const sessionView = (
  session: ReturnType<typeof fakeSession>,
  store = createInMemoryOfflineStore(),
) =>
  render(
    <MobileProviders mode="real" session={session} openOfflineStore={() => store}>
      <Account />
    </MobileProviders>,
  );

it('remembers the signed-in account on a fresh launch without network', async () => {
  const online = await sessionView(fakeSession({ me: async () => ({ ...account, extra: true }) }));
  await screen.findByText(account.displayName);
  await online.unmount();

  await sessionView(fakeSession({ me: unreachable }));

  expect(await screen.findByText(account.displayName)).toBeVisible();
  expect([...items.values()].map((stored) => JSON.parse(stored))).toEqual([account]);
});

it('forgets the remembered account when the server confirms there is no session', async () => {
  const online = await sessionView(fakeSession());
  await screen.findByText(account.displayName);
  expect(items.size).toBe(1);
  await online.unmount();

  await sessionView(fakeSession({ me: async () => null }));

  expect(await screen.findByText('signed-out')).toBeVisible();
  expect(items.size).toBe(0);
});

it('clears the secure identity on logout and does not restore it without network', async () => {
  const online = await sessionView(fakeSession());
  await screen.findByText(account.displayName);
  expect(items.size).toBe(1);

  await fireEvent.press(screen.getByRole('button', { name: 'Sair' }));
  expect(await screen.findByText('signed-out')).toBeVisible();
  expect(items.size).toBe(0);
  await online.unmount();

  await sessionView(fakeSession({ me: unreachable }));
  expect(await screen.findByText('error')).toBeVisible();
});

it('erases the copies when the account was deleted on another device (ADR-022)', async () => {
  const online = await sessionView(fakeSession());
  await screen.findByText(account.displayName);
  await online.unmount();
  const store = createInMemoryOfflineStore();
  const clear = jest.spyOn(store, 'clear');
  let announce = () => {};

  await sessionView(
    fakeSession({
      onAccountDeleted: (listener) => {
        announce = listener;
        return () => undefined;
      },
      me: async () => {
        announce();
        return null;
      },
    }),
    store,
  );

  expect(await screen.findByText('signed-out')).toBeVisible();
  expect(clear).toHaveBeenCalled();
  expect(items.size).toBe(0);
});

it.each(['{', '{"id":42}'])('rejects a damaged identity record %s', async (stored) => {
  const online = await sessionView(fakeSession());
  await screen.findByText(account.displayName);
  const [key] = items.keys();
  if (!key) throw new Error('Expected a remembered account');
  items.set(key, stored);
  await online.unmount();

  await sessionView(fakeSession({ me: unreachable }));

  expect(await screen.findByText('error')).toBeVisible();
});

it('installs a package that matches the SHA-256 supplied by the real API', async () => {
  const store = createInMemoryOfflineStore();
  const send = fakeApi({
    'GET /events/e1/offline-manifest?purpose=download': {
      status: 200,
      body: {
        manifest: {
          eventId: 'e1',
          eventTitle: 'Missa da API',
          revision: 1,
          validUntil: '2099-01-01T00:00:00.000Z',
          items: [
            {
              itemKey: 'k1',
              songVersionId: 'v1',
              hash: '27614504d13abb287181df434b32c622076c781962c565f904c8b1275596f493',
              songTitle: 'Caminho da API',
              originalKey: 'G',
              eventKey: 'G',
              moment: 'entrance',
              momentName: null,
              referenceUrl: null,
            },
          ],
        },
        payloads: { v1: realVersion.chordPro },
      },
    },
  });

  await sessionView(fakeSession({ send }), store);
  await screen.findByText(account.displayName);
  await fireEvent.press(screen.getByRole('button', { name: 'Baixar' }));

  expect(await screen.findByText('ready')).toBeVisible();
  expect((await store.read('e1'))?.payloads).toEqual({ v1: realVersion.chordPro });
});
