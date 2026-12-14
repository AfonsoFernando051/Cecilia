import { ApiError } from '@missa/api-client';
import { copyOf } from '@missa/sync/testing';
import { screen } from '@testing-library/react';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { account, renderRealApp } from '../../test/render-real-app';
import { createIndexedDbOfflineStore } from './indexeddb-offline-store';
import { OfflineCopiesScreen } from './offline-copies-screen';

const unreachable = async () => {
  throw new ApiError('network');
};

/** O aparelho de uma conta que já baixou o evento `e1`, valendo até `validUntil`. */
async function deviceWith(validUntil: string | null, kind?: 'playlist') {
  const browser = new IDBFactory();
  const openOfflineStore = (accountId: string) => createIndexedDbOfflineStore(accountId, browser);
  if (validUntil) {
    const kept = copyOf('e1', 3);
    const store = openOfflineStore(account.id);
    await store.stage({
      ...kept,
      manifest: { ...kept.manifest, validUntil, ...(kind ? { kind } : {}) },
    });
    await store.commit('e1', 3);
  }
  return { openOfflineStore };
}

afterEach(() => vi.unstubAllEnvs());

describe('OfflineCopiesScreen', () => {
  it('lists what the device kept and opens the musician mode, with the server unreachable', async () => {
    renderRealApp(
      <OfflineCopiesScreen />,
      { send: unreachable },
      await deviceWith('2099-01-01T12:00:00.000Z'),
    );

    expect(await screen.findByText('Missa e1')).toBeTruthy();
    expect(screen.getByText(/Revisão 3/)).toBeTruthy();
    expect(screen.getByText(/Vale até 1 de janeiro/)).toBeTruthy();
    expect(screen.getByRole('link', { name: /Abrir modo músico/ }).getAttribute('href')).toBe(
      '/offline?event=e1',
    );
  });

  it('tells a playlist copy from an event one, and opens it as a playlist (BR34)', async () => {
    renderRealApp(
      <OfflineCopiesScreen />,
      { send: unreachable },
      await deviceWith('2099-01-01T12:00:00.000Z', 'playlist'),
    );

    expect(await screen.findByText('Playlist')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Abrir modo músico/ }).getAttribute('href')).toBe(
      '/offline?playlist=e1',
    );
  });

  it('does not open a copy past its validity, and says how to renew it', async () => {
    renderRealApp(
      <OfflineCopiesScreen />,
      { send: unreachable },
      await deviceWith('2020-01-01T12:00:00.000Z'),
    );

    expect(await screen.findByText('Missa e1')).toBeTruthy();
    expect(screen.getByText(/Cópia vencida em 1 de janeiro/)).toBeTruthy();
    expect(screen.getByText(/Conecte-se para renovar/)).toBeTruthy();
    expect(screen.queryByRole('link', { name: /Abrir modo músico/ })).toBeNull();
  });

  it('offers the tuner, which needs no server, with a way back to the copies', async () => {
    renderRealApp(<OfflineCopiesScreen />, { send: unreachable }, await deviceWith(null));

    const tuner = await screen.findByRole('link', { name: 'Abrir o afinador' });

    expect(tuner.getAttribute('href')).toBe('/tuner?back=%2Foffline');
  });

  it('does not offer the tuner with the build switch off', async () => {
    vi.stubEnv('NEXT_PUBLIC_TUNER', 'off');
    renderRealApp(<OfflineCopiesScreen />, { send: unreachable }, await deviceWith(null));

    await screen.findByText('Nenhuma cópia neste aparelho');

    expect(screen.queryByRole('link', { name: 'Abrir o afinador' })).toBeNull();
  });

  it('says so when the device has no copy', async () => {
    renderRealApp(<OfflineCopiesScreen />, { send: unreachable }, await deviceWith(null));

    expect(await screen.findByText('Nenhuma cópia neste aparelho')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Tentar de novo' }).getAttribute('href')).toBe('/');
  });
});
