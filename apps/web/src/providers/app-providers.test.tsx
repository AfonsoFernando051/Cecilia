import { useSession } from '@missa/app-core';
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
