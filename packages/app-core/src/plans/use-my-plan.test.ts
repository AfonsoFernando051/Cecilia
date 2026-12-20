import { MOCK_IDS } from '@missa/api-client/mock';
import { ENTITLEMENTS } from '@missa/domain';
import { act, waitFor } from '@testing-library/react';
import { useQueryClient } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';
import { switchAccount } from '../session/switch-account';
import { renderCoreHook } from '../test/render-core-hook';
import { useMyPlan } from './use-my-plan';

const FREE_WITH_EVERYTHING = { planId: 'free', entitlements: ENTITLEMENTS };

describe('useMyPlan (RF24, BR48)', () => {
  it('shows the plan the server gives the account', async () => {
    const { result } = await renderCoreHook(useMyPlan);

    await waitFor(() => expect(result.current.plan).toEqual(FREE_WITH_EVERYTHING));
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it('says when the plan could not be read, and reads it again on retry', async () => {
    const { result } = await renderCoreHook(useMyPlan, {
      setup: (mock) => mock.controls.set({ failNext: 'server' }),
    });

    await waitFor(() => expect(result.current.error).toMatchObject({ kind: 'server' }));
    expect(result.current.plan).toBeNull();

    act(() => result.current.retry());

    await waitFor(() => expect(result.current.plan).toEqual(FREE_WITH_EVERYTHING));
    expect(result.current.error).toBeNull();
  });

  it('asks again for the next account, instead of keeping the plan of the previous one', async () => {
    let asked = 0;
    const { result, mock } = await renderCoreHook(
      () => ({ plan: useMyPlan(), queryClient: useQueryClient() }),
      {
        setup: (server) => {
          const mine = server.client.plans.mine.bind(server.client.plans);
          server.client.plans.mine = () => {
            asked += 1;
            return mine();
          };
        },
      },
    );
    await waitFor(() => expect(result.current.plan.plan).not.toBeNull());
    await mock.controls.signInAs(MOCK_IDS.users.bruno);
    const bruno = await mock.client.session.me();

    act(() => switchAccount(result.current.queryClient, bruno));

    await waitFor(() => expect(asked).toBe(2));
  });
});
