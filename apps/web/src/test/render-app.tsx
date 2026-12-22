import { createMockApiClient, MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import type { AppVisibility, FrameScheduler, MicrophoneSource } from '@missa/app-core';
import type { Messages } from '@missa/i18n';
import type { OfflineStore } from '@missa/sync';
import { render, type RenderResult } from '@testing-library/react';
import type { ReactElement } from 'react';
import { AppProviders } from '../providers/app-providers';

import { InMinistry, firstMinistryOf } from './in-ministry';

export const TEST_NOW = '2026-11-30T12:00:00.000Z';

export interface AppRender extends RenderResult {
  readonly mock: MockApiClient;
}

export interface RenderAppOptions {
  /** Usuário da sessão simulada; `null` começa sem sessão. */
  readonly userId?: string | null;
  /** Preparação do servidor simulado antes de renderizar. */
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
  /** Microfone e visibilidade da aba simulados, para o afinador. */
  readonly microphone?: MicrophoneSource;
  readonly appVisibility?: AppVisibility;
  /** Quadros da tela que o teste avança, para a rolagem automática. */
  readonly frames?: FrameScheduler;
}

/** Renderiza com provedores reais e um servidor simulado sem latência. */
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
  }: RenderAppOptions = {},
): Promise<AppRender> {
  const mock = given ?? createMockApiClient({ latencyMs: 0, now: () => new Date(TEST_NOW) });
  if (userId && !given) await mock.controls.signInAs(userId);
  const ministryId = userId && !justSignedIn ? await firstMinistryOf(mock) : null;
  if (setup) await setup(mock);
  return {
    mock,
    ...render(
      <AppProviders
        mock={mock}
        clock={clock}
        messages={messages}
        {...(offlineStore ? { openOfflineStore: () => offlineStore } : {})}
        {...(microphone ? { microphone } : {})}
        {...(appVisibility ? { appVisibility } : {})}
        {...(frames ? { frames } : {})}
      >
        {ministryId ? <InMinistry id={ministryId}>{ui}</InMinistry> : ui}
      </AppProviders>,
    ),
  };
}
