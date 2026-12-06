import { useSession } from '@missa/app-core';
import { createInMemoryOfflineStore } from '@missa/sync';
import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppProviders } from './app-providers';

function Status() {
  const { status, user } = useSession();
  return <p>{`${status} ${user?.displayName ?? ''}`.trim()}</p>;
}

afterEach(() => vi.unstubAllGlobals());

describe('AppProviders in real mode', () => {
  it('asks the API of the same origin who is signed in', async () => {
    const account = {
      id: '1',
      displayName: 'Pessoa da API',
      email: 'api@exemplo.invalid',
      isModerator: false,
    };
    const fetch = vi.fn(async () => new Response(JSON.stringify(account), { status: 200 }));
    vi.stubGlobal('fetch', fetch);

    render(
      <AppProviders mode="real">
        <Status />
      </AppProviders>,
    );

    expect(await screen.findByText('signed-in Pessoa da API')).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith(
      '/api/v1/me',
      expect.objectContaining({ credentials: 'same-origin' }),
    );
  });

  it('is signed out when the API says so, without any demonstration account', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(null, { status: 401 })),
    );

    render(
      <AppProviders mode="real">
        <Status />
      </AppProviders>,
    );

    expect(await screen.findByText('signed-out')).toBeTruthy();
  });
});

describe('AppProviders remembering who signed in on this device', () => {
  const account = {
    id: '1',
    displayName: 'Pessoa da API',
    email: 'api@exemplo.invalid',
    isModerator: false,
  };
  const reachable = () =>
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify(account), { status: 200 })),
    );
  const unreachable = () =>
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch');
      }),
    );
  const device = { offlineDownloads: true, openOfflineStore: () => createInMemoryOfflineStore() };

  it('keeps the person signed in when the app opens without the server, with offline copies on', async () => {
    reachable();
    const first = render(
      <AppProviders mode="real" {...device}>
        <Status />
      </AppProviders>,
    );
    expect(await screen.findByText('signed-in Pessoa da API')).toBeTruthy();
    first.unmount();

    unreachable();
    render(
      <AppProviders mode="real" {...device}>
        <Status />
      </AppProviders>,
    );

    expect(await screen.findByText('signed-in Pessoa da API')).toBeTruthy();
  });

  it('remembers nothing where the device keeps no copies', async () => {
    reachable();
    const first = render(
      <AppProviders mode="real">
        <Status />
      </AppProviders>,
    );
    expect(await screen.findByText('signed-in Pessoa da API')).toBeTruthy();
    first.unmount();
    expect(window.localStorage.length).toBe(0);

    unreachable();
    render(
      <AppProviders mode="real">
        <Status />
      </AppProviders>,
    );

    expect(await screen.findByText('error')).toBeTruthy();
  });

  it('forgets the person once the server says nobody is signed in', async () => {
    reachable();
    const first = render(
      <AppProviders mode="real" {...device}>
        <Status />
      </AppProviders>,
    );
    expect(await screen.findByText('signed-in Pessoa da API')).toBeTruthy();
    first.unmount();

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(null, { status: 401 })),
    );
    const second = render(
      <AppProviders mode="real" {...device}>
        <Status />
      </AppProviders>,
    );
    expect(await screen.findByText('signed-out')).toBeTruthy();
    second.unmount();

    unreachable();
    render(
      <AppProviders mode="real" {...device}>
        <Status />
      </AppProviders>,
    );
    expect(await screen.findByText('error')).toBeTruthy();
  });
});
