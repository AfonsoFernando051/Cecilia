import { ApiError, type ApiClient } from '@missa/api-client';
import { createMockApiClient, MOCK_IDS } from '@missa/api-client/mock';
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderCoreHook } from '../test/render-core-hook';
import { renderWrapper, TEST_NOW } from '../test/wrapper';
import { useLinkFill } from './link-fill';

const asAdmin = { userId: MOCK_IDS.users.carla };
const FAST = { pollMs: 10 };

async function linkFill() {
  const rendered = await renderCoreHook(() => useLinkFill(FAST), asAdmin);
  await waitFor(() => expect(rendered.result.current.status.data).toBeDefined());
  return rendered;
}

describe('useLinkFill', () => {
  it('shows an idle library and lets an administrator ask', async () => {
    const { result } = await linkFill();

    expect(result.current.status.data?.request).toBeNull();
    expect(result.current.running).toBe(false);
    expect(result.current.canRequest).toBe(true);
  });

  it('keeps people who do not administer the platform out, with the reason', async () => {
    const { result } = await renderCoreHook(() => useLinkFill(FAST));

    await waitFor(() => expect(result.current.status.isError).toBe(true));
    expect(result.current.canRequest).toBe(false);
  });

  it('asks, reports the request as running and blocks a second ask', async () => {
    const rendered = await linkFill();

    const done = await act(() => rendered.result.current.request());

    expect(done).toBe(true);
    expect(rendered.result.current.notice).toBe(
      'Pedido registrado. O preenchimento segue em segundo plano.',
    );
    expect(rendered.result.current.running).toBe(true);
    expect(rendered.result.current.canRequest).toBe(false);
  });

  it('follows the request until it is completed, and then lets it be asked again', async () => {
    const rendered = await linkFill();
    await act(() => rendered.result.current.request());

    await waitFor(() => expect(rendered.result.current.running).toBe(false));

    expect(rendered.result.current.status.data?.request?.state).toBe('completed');
    expect(rendered.result.current.canRequest).toBe(true);
  });

  it('does not poll while nothing is running', async () => {
    const rendered = await linkFill();
    const calls: number[] = [];
    const original = rendered.mock.client.admin.linkFillStatus;
    rendered.mock.client.admin.linkFillStatus = async () => {
      calls.push(Date.now());
      return original();
    };

    await new Promise((resolve) => setTimeout(resolve, 80));

    expect(calls).toEqual([]);
  });

  describe('when the server refuses', () => {
    async function refusedWith(error: ApiError) {
      const mock = createMockApiClient({ latencyMs: 0, now: () => new Date(TEST_NOW) });
      await mock.controls.signInAs(MOCK_IDS.users.carla);
      const client: ApiClient = {
        ...mock.client,
        admin: {
          ...mock.client.admin,
          requestLinkFill: async () => {
            throw error;
          },
        },
      };
      const rendered = renderHook(() => useLinkFill(FAST), {
        wrapper: renderWrapper(mock, { api: client }),
      });
      await waitFor(() => expect(rendered.result.current.status.data).toBeDefined());
      const done = await act(() => rendered.result.current.request());
      return { done, rendered };
    }

    it('says that the server has no keys', async () => {
      const { done, rendered } = await refusedWith(
        new ApiError('conflict', 'link-fill-unavailable'),
      );

      expect(done).toBe(false);
      expect(rendered.result.current.failure).toContain('chaves');
      expect(rendered.result.current.running).toBe(false);
    });

    it('says that it is restricted to administrators', async () => {
      const { rendered } = await refusedWith(new ApiError('forbidden'));

      expect(rendered.result.current.failure).toBe(
        'Só quem administra a plataforma pede o preenchimento de links.',
      );
    });

    it('tells when the server could not be reached', async () => {
      const { rendered } = await refusedWith(new ApiError('network'));

      expect(rendered.result.current.failure).toContain('internet');
    });
  });

  it('explains that no service has its key when none is available', async () => {
    const mock = createMockApiClient({ latencyMs: 0, now: () => new Date(TEST_NOW) });
    await mock.controls.signInAs(MOCK_IDS.users.carla);
    const base = await mock.client.admin.linkFillStatus();
    const client: ApiClient = {
      ...mock.client,
      admin: {
        ...mock.client.admin,
        linkFillStatus: async () => ({ ...base, available: { youtube: false, spotify: false } }),
      },
    };
    const { result } = renderHook(() => useLinkFill(FAST), {
      wrapper: renderWrapper(mock, { api: client }),
    });

    await waitFor(() => expect(result.current.status.data).toBeDefined());

    expect(result.current.canRequest).toBe(false);
    expect(result.current.anyAvailable).toBe(false);
  });
});
