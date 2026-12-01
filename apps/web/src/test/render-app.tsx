import { createMockApiClient, MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import { render, type RenderResult } from '@testing-library/react';
import type { ReactElement } from 'react';
import { AppProviders } from '../providers/app-providers';

export const TEST_NOW = '2026-11-30T12:00:00.000Z';

export interface AppRender extends RenderResult {
  readonly mock: MockApiClient;
}

interface RenderAppOptions {
  /** Usuário da sessão simulada; `null` começa sem sessão. */
  readonly userId?: string | null;
  /** Preparação do servidor simulado antes de renderizar. */
  readonly setup?: (mock: MockApiClient) => Promise<unknown>;
}

/** Renderiza com provedores reais e um servidor simulado sem latência. */
export async function renderApp(
  ui: ReactElement,
  { userId = MOCK_IDS.users.ana, setup }: RenderAppOptions = {},
): Promise<AppRender> {
  const clock = () => new Date(TEST_NOW);
  const mock = createMockApiClient({ latencyMs: 0, now: clock });
  if (userId) await mock.controls.signInAs(userId);
  if (setup) await setup(mock);
  return {
    mock,
    ...render(
      <AppProviders mock={mock} clock={clock}>
        {ui}
      </AppProviders>,
    ),
  };
}
