import { ApiError } from '@missa/api-client';
import type { AuthorizedRequests } from '@missa/api-client/http';
import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it, vi } from 'vitest';
import { fakeApi, offlinePackage } from '../../test/fake-api';
import { account, renderRealApp } from '../../test/render-real-app';
import { CopyNotices } from './copy-notices';
import { createIndexedDbOfflineStore } from './indexeddb-offline-store';
import { OfflineCopiesScreen } from './offline-copies-screen';

const SHORT_VALIDITY = '2098-06-01T00:00:00.000Z';
const RENEWED_VALIDITY = offlinePackage.manifest.validUntil;

/** O aparelho de uma conta com o repertório `e1` guardado, como o servidor o entregou. */
async function deviceKeeping(validUntil: string) {
  const browser = new IDBFactory();
  const openOfflineStore = (accountId: string) => createIndexedDbOfflineStore(accountId, browser);
  const store = openOfflineStore(account.id);
  await store.stage({
    manifest: { ...offlinePackage.manifest, validUntil },
    payloads: offlinePackage.payloads,
    downloadedAt: '2026-11-30T12:00:00.000Z',
  });
  await store.commit('e1', offlinePackage.manifest.revision);
  return { device: { offlineDownloads: true, openOfflineStore }, store };
}

const screens = (
  <>
    <CopyNotices />
    <OfflineCopiesScreen />
  </>
);

const manifestRoute = 'GET /events/e1/offline-manifest';
const manifestPath = '/events/e1/offline-manifest?purpose=download';

/** O app já pediu ao servidor o que ele entrega para a cópia guardada. */
const askedForCopy = (send: { mock: { calls: readonly (readonly unknown[])[] } }) =>
  send.mock.calls.some(([path]) => path === manifestPath);

describe('syncing the copies in the browser (RF22, BR12)', () => {
  it('warns that the access was withdrawn, and the copy is gone from the device', async () => {
    const { device, store } = await deviceKeeping(SHORT_VALIDITY);

    renderRealApp(
      screens,
      { send: fakeApi({ [manifestRoute]: { status: 403, body: undefined } }) },
      device,
    );

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain(
      'Seu acesso a "Missa da API" foi retirado. A cópia foi apagada deste aparelho.',
    );
    expect(await store.list()).toEqual([]);
    expect(await screen.findByText('Nenhuma cópia neste aparelho')).toBeTruthy();
  });

  it('lets the person dismiss the warning', async () => {
    const user = userEvent.setup();
    const { device } = await deviceKeeping(SHORT_VALIDITY);
    renderRealApp(
      screens,
      { send: fakeApi({ [manifestRoute]: { status: 403, body: undefined } }) },
      device,
    );
    await screen.findByRole('alert');

    await user.click(screen.getByRole('button', { name: 'Entendi' }));

    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('opens the copies and says nothing when the server cannot be reached', async () => {
    const { device, store } = await deviceKeeping(SHORT_VALIDITY);

    renderRealApp(
      screens,
      {
        send: async () => {
          throw new ApiError('network');
        },
      },
      device,
    );

    expect(await screen.findByText('Missa da API')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(await store.list()).toHaveLength(1);
  });

  it('checks the copies again when the browser says the connection is back', async () => {
    const { device, store } = await deviceKeeping(SHORT_VALIDITY);
    const server = fakeApi();
    let online = false;
    const send = vi.fn<AuthorizedRequests['send']>(async (path, request) => {
      if (!online) throw new ApiError('network');
      return server(path, request);
    });
    renderRealApp(screens, { send }, device);
    // A conferência ao abrir tentou e não alcançou o servidor.
    await waitFor(() => expect(askedForCopy(send)).toBe(true));
    await act(async () => {});
    expect((await store.read('e1'))?.manifest.validUntil).toBe(SHORT_VALIDITY);

    online = true;
    act(() => {
      window.dispatchEvent(new Event('online'));
    });

    await waitFor(async () =>
      expect((await store.read('e1'))?.manifest.validUntil).toBe(RENEWED_VALIDITY),
    );
  });

  it('keeps the last valid copy when the new one does not match its checksum', async () => {
    const { device, store } = await deviceKeeping(SHORT_VALIDITY);
    const tampered = {
      ...offlinePackage,
      manifest: { ...offlinePackage.manifest, revision: 2 },
      payloads: { v1: 'conteúdo adulterado' },
    };
    const send = fakeApi({ [manifestRoute]: { status: 200, body: tampered } });

    renderRealApp(screens, { send }, device);

    await waitFor(() => expect(askedForCopy(send)).toBe(true));
    await act(async () => {});
    const kept = await store.read('e1');
    expect(kept?.manifest.revision).toBe(1);
    expect(kept?.payloads).toEqual(offlinePackage.payloads);
  });
});
