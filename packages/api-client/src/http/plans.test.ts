import { ENTITLEMENTS } from '@missa/domain';
import { describe, expect, it } from 'vitest';
import { BASE_URL, fakeServer } from './fake-server';
import { createSender } from './http';
import { createHttpPlansApi } from './plans';

function setup(routes: Parameters<typeof fakeServer>[0]) {
  const server = fakeServer(routes);
  const send = createSender({ baseUrl: BASE_URL, fetch: server.fetch }, 'omit');
  return { server, api: createHttpPlansApi(send) };
}

const answer = (body: unknown) => ({ 'GET /me/entitlements': { status: 200, body } });

describe('plan of the account over HTTP (RF24, ADR-046)', () => {
  it('reads the plan and the entitlements the server grants', async () => {
    const { server, api } = setup(answer({ planId: 'free', entitlements: [...ENTITLEMENTS] }));

    await expect(api.mine()).resolves.toEqual({ planId: 'free', entitlements: ENTITLEMENTS });
    expect(server.calls.map(({ route }) => route)).toEqual(['GET /me/entitlements']);
  });

  it('shows only what the server grants, adding nothing of its own', async () => {
    const { api } = setup(answer({ planId: 'free', entitlements: ['offline'] }));

    await expect(api.mine()).resolves.toEqual({ planId: 'free', entitlements: ['offline'] });
  });

  it('ignores an entitlement this version of the app does not know yet', async () => {
    const { api } = setup(answer({ planId: 'free', entitlements: ['offline', 'future_thing'] }));

    await expect(api.mine()).resolves.toEqual({ planId: 'free', entitlements: ['offline'] });
  });

  it.each([
    ['an unknown plan', { planId: 'gold', entitlements: [] }],
    ['entitlements that are not a list', { planId: 'free', entitlements: 'offline' }],
    ['no body', undefined],
  ])('refuses %s as an unexpected response', async (_case, body) => {
    const { api } = setup(answer(body));

    await expect(api.mine()).rejects.toMatchObject({ kind: 'server' });
  });

  it('says the session is over when the server refuses it', async () => {
    const { api } = setup({ 'GET /me/entitlements': { status: 401 } });

    await expect(api.mine()).rejects.toMatchObject({ kind: 'unauthorized' });
  });
});
