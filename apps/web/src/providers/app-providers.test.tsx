import { useSession, useTunerAvailable } from '@missa/app-core';
import { createMockApiClient, MOCK_IDS } from '@missa/api-client/mock';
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
      isAdmin: false,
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
    isAdmin: false,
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
  const device = { openOfflineStore: () => createInMemoryOfflineStore() };

  it('remembers nobody and registers no service worker in the demonstration', async () => {
    const register = vi.fn(async () => undefined);
    vi.stubGlobal('navigator', { ...navigator, serviceWorker: { register } });
    const mock = createMockApiClient();
    mock.controls.signInAs(MOCK_IDS.users.ana);
    render(
      <AppProviders mode="demo" mock={mock}>
        <Status />
      </AppProviders>,
    );

    expect(await screen.findByText(/^signed-in/)).toBeTruthy();
    expect(window.localStorage.length).toBe(0);
    expect(register).not.toHaveBeenCalled();
  });

  it('keeps the person signed in when the app opens without the server', async () => {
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

describe('AppProviders and an account deleted on another device (ADR-022)', () => {
  const account = {
    id: '1',
    displayName: 'Pessoa da API',
    email: 'api@exemplo.invalid',
    isModerator: false,
    isAdmin: false,
  };

  afterEach(() => {
    document.cookie = 'mm_csrf=; max-age=0';
    window.localStorage.clear();
  });

  it('erases the copies and who it remembered when the renewal says the account is gone', async () => {
    const store = createInMemoryOfflineStore();
    const clear = vi.spyOn(store, 'clear');
    const device = { openOfflineStore: () => store };
    document.cookie = 'mm_csrf=token';
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify(account), { status: 200 })),
    );
    const first = render(
      <AppProviders mode="real" {...device}>
        <Status />
      </AppProviders>,
    );
    expect(await screen.findByText('signed-in Pessoa da API')).toBeTruthy();
    first.unmount();

    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(JSON.stringify({ message: 'account_deleted' }), {
            status: 401,
          }),
      ),
    );
    render(
      <AppProviders mode="real" {...device}>
        <Status />
      </AppProviders>,
    );

    expect(await screen.findByText('signed-out')).toBeTruthy();
    expect(clear).toHaveBeenCalled();
    expect(window.localStorage.getItem('missa-identity')).toBeNull();
  });
});

describe('AppProviders and the tuner (ADR-033)', () => {
  function TunerEntry() {
    return <p>{useTunerAvailable() ? 'tuner available' : 'no tuner'}</p>;
  }

  it.each(['demo', 'real'] as const)(
    'offers the tuner in %s mode, with the microphone and the visibility of the browser',
    (mode) => {
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => new Response(null, { status: 401 })),
      );

      render(
        <AppProviders mode={mode}>
          <TunerEntry />
        </AppProviders>,
      );

      expect(screen.getByText('tuner available')).toBeTruthy();
    },
  );
});
