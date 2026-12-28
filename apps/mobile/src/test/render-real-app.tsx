import type { Messages } from '@missa/i18n';
import type { SessionApi } from '@missa/api-client';
import type { AuthorizedRequests } from '@missa/api-client/http';
import type { User } from '@missa/domain';
import { render } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { MobileProviders } from '../providers/mobile-providers';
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
    me: jest.fn(async () => account as User | null),
    signIn: jest.fn(async () => account),
    signUp: jest.fn(async () => account),
    signOut: jest.fn(async () => undefined),
    requestAccountDeletion: jest.fn(async () => ({ purgeAfter: '2026-12-22T12:00:00.000Z' })),
    requestPasswordReset: jest.fn(async () => undefined),
    resetPassword: jest.fn(async () => undefined),
    signInWithGoogle: jest.fn(async () => account),
    signInMethods: jest.fn(async () => ({ password: true, google: false })),
    linkGoogle: jest.fn(async () => undefined),
    createPassword: jest.fn(async () => undefined),
    send: fakeApi(),
    sendPublic: fakeApi(),
    onEnded: () => () => undefined,
    ...overrides,
  } satisfies SessionApi & AuthorizedRequests;
}

/** Client IDs de mentira, como os de um ambiente com a entrada com Google ligada. */
export const googleClientIds = {
  webClientId: 'web.apps.googleusercontent.com',
  iosClientId: 'ios.apps.googleusercontent.com',
};

/** Renderiza no modo real, sem servidor simulado. */
export async function renderRealApp(
  ui: ReactElement,
  overrides: Partial<SessionApi & AuthorizedRequests> = {},
  options: { googleClientIds?: Partial<typeof googleClientIds>; messages?: Messages } = {},
) {
  const session = fakeSession(overrides);
  const view = await render(
    <MobileProviders mode="real" session={session} {...options}>
      {ui}
    </MobileProviders>,
  );
  return { session, ...view };
}
