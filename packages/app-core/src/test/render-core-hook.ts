import { createMockApiClient, MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import { renderHook } from '@testing-library/react';
import type { PlatformServices } from '../platform/services';
import { renderWrapper, TEST_NOW } from './wrapper';

/** Renderiza um hook com os provedores reais e um usuário já conectado. */
export async function renderCoreHook<Result>(
  hook: () => Result,
  {
    userId = MOCK_IDS.users.ana,
    offline = false,
    services = {},
    setup,
  }: {
    userId?: string | null;
    offline?: boolean;
    services?: Partial<PlatformServices>;
    /** Prepara o servidor simulado antes de renderizar. */
    setup?: (mock: MockApiClient) => void | Promise<void>;
  } = {},
) {
  const mock: MockApiClient = createMockApiClient({ latencyMs: 0, now: () => new Date(TEST_NOW) });
  if (userId) await mock.controls.signInAs(userId);
  if (offline) mock.controls.set({ offline: true });
  await setup?.(mock);
  return { mock, ...renderHook(hook, { wrapper: renderWrapper(mock, services) }) };
}
