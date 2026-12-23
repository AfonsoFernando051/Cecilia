import { createMockApiClient, MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import type { AppVisibility, FrameScheduler, MicrophoneSource, PushDevice } from '@missa/app-core';
import type { Messages } from '@missa/i18n';
import type { OfflineStore } from '@missa/sync';
import { render } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { MobileProviders } from '../providers/mobile-providers';

import { InMinistry, firstMinistryOf } from './in-ministry';

export const TEST_NOW = '2026-11-30T12:00:00.000Z';

interface RenderAppOptions {
  /** Usuário da sessão simulada; `null` começa sem sessão. */
  readonly userId?: string | null;
  /** Como quem acabou de entrar, no "Meu espaço", em vez de no primeiro ministério. */
  readonly justSignedIn?: boolean;
  readonly setup?: (mock: MockApiClient) => Promise<unknown>;
  /** Relógio do aparelho; o do servidor simulado continua em `TEST_NOW`. */
  readonly clock?: () => Date;
  /** Cópias offline já guardadas no aparelho. */
  readonly offlineStore?: OfflineStore;
  /** Outro catálogo de textos, como o pseudo-idioma. */
  readonly messages?: Messages;
  /** Servidor simulado já preparado, quando o teste precisa dele antes de renderizar. */
  readonly mock?: MockApiClient;
  /** Microfone e `AppState` de mentira, para o afinador. */
  readonly microphone?: MicrophoneSource;
  readonly appVisibility?: AppVisibility;
  /** Quadros da tela que o teste avança, para a rolagem automática. */
  readonly frames?: FrameScheduler;
  /** Notificações do aparelho de mentira, para os avisos (ADR-044). */
  readonly pushDevice?: PushDevice;
}

/** Renderiza com os provedores reais e um servidor simulado sem latência. */
export async function renderApp(
  ui: ReactElement,
  {
    userId = MOCK_IDS.users.ana,
    justSignedIn = false,
    setup,
    clock = () => new Date(TEST_NOW),
    offlineStore,
    messages,
    mock: given,
    microphone,
    appVisibility,
    frames,
    pushDevice,
  }: RenderAppOptions = {},
) {
  const mock = given ?? createMockApiClient({ latencyMs: 0, now: () => new Date(TEST_NOW) });
  if (userId && !given) await mock.controls.signInAs(userId);
  const ministryId = userId && !justSignedIn ? await firstMinistryOf(mock) : null;
  if (setup) await setup(mock);
  const view = await render(
    <MobileProviders
      mode="demo"
      mock={mock}
      clock={clock}
      messages={messages}
      openOfflineStore={offlineStore ? () => offlineStore : undefined}
      microphone={microphone}
      appVisibility={appVisibility}
      frames={frames}
      pushDevice={pushDevice}
    >
      {ministryId ? <InMinistry id={ministryId}>{ui}</InMinistry> : ui}
    </MobileProviders>,
  );
  return { mock, ...view };
}
