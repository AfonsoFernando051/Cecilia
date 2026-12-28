import type { Messages } from '@missa/i18n';
import type { SessionApi } from '@missa/api-client';
import type { AuthorizedRequests } from '@missa/api-client/http';
import type { PushDevice } from '@missa/app-core';
import type { User } from '@missa/domain';
import { createInMemoryOfflineStore, type OfflineStore } from '@missa/sync';
import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { vi } from 'vitest';
import type { GoogleWeb } from '../features/auth/google-web';
import { AppProviders } from '../providers/app-providers';
import { fakeApi } from './fake-api';

export const account: User = {
  id: '11111111-1111-4111-8111-111111111111',
  displayName: 'Pessoa Real',
  email: 'real@exemplo.invalid',
  isModerator: false,
  isAdmin: false,
};

/** Sessão de mentira da API real; sobrescreva o que o teste precisa observar. */
export function fakeSession(overrides: Partial<SessionApi & AuthorizedRequests> = {}) {
  return {
    me: vi.fn(async () => account as User | null),
    signIn: vi.fn(async () => account),
    signUp: vi.fn(async () => account),
    signOut: vi.fn(async () => undefined),
    signInWithGoogle: vi.fn(async () => account),
    signInMethods: vi.fn(async () => ({ password: true, google: false })),
    linkGoogle: vi.fn(async () => undefined),
    createPassword: vi.fn(async () => undefined),
    requestPasswordReset: vi.fn(async () => undefined),
    resetPassword: vi.fn(async () => undefined),
    requestAccountDeletion: vi.fn(async () => ({ purgeAfter: '2026-12-22T12:00:00.000Z' })),
    send: fakeApi(),
    sendPublic: fakeApi(),
    onEnded: () => () => undefined,
    ...overrides,
  } satisfies SessionApi & AuthorizedRequests;
}

/** Renderiza no modo real, sem servidor simulado. */
export function renderRealApp(
  ui: ReactElement,
  overrides: Partial<SessionApi & AuthorizedRequests> = {},
  device: {
    readonly openOfflineStore?: (accountId: string) => OfflineStore;
    /** Outro catálogo de textos, como o pseudo-idioma. */
    readonly messages?: Messages;
    /** O botão do Google, onde o ambiente tem o client ID (ADR-029). */
    readonly google?: GoogleWeb;
    /** As notificações deste navegador. */
    readonly pushDevice?: PushDevice;
  } = {},
) {
  const session = fakeSession(overrides);
  // O jsdom não tem IndexedDB: sem um armazenamento escolhido, as cópias ficam na memória.
  const { openOfflineStore = () => createInMemoryOfflineStore() } = device;
  return {
    session,
    ...render(
      <AppProviders
        mode="real"
        session={session}
        openOfflineStore={openOfflineStore}
        messages={device.messages}
        google={device.google}
        {...(device.pushDevice ? { pushDevice: device.pushDevice } : {})}
      >
        {ui}
      </AppProviders>,
    ),
  };
}
