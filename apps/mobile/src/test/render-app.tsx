import { createMockApiClient, MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import { render } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { MobileProviders } from '../providers/mobile-providers';

export const TEST_NOW = '2026-11-30T12:00:00.000Z';

interface RenderAppOptions {
  /** Usuário da sessão simulada; `null` começa sem sessão. */
  readonly userId?: string | null;
  readonly setup?: (mock: MockApiClient) => Promise<unknown>;
}

/** Renderiza com os provedores reais e um servidor simulado sem latência. */
export async function renderApp(
  ui: ReactElement,
  { userId = MOCK_IDS.users.ana, setup }: RenderAppOptions = {},
) {
  const clock = () => new Date(TEST_NOW);
  const mock = createMockApiClient({ latencyMs: 0, now: clock });
  if (userId) await mock.controls.signInAs(userId);
  if (setup) await setup(mock);
  const view = await render(
    <MobileProviders mock={mock} clock={clock}>
      {ui}
    </MobileProviders>,
  );
  return { mock, ...view };
}
