import type { SessionApi } from '@missa/api-client';
import type { User } from '@missa/domain';
import { render } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { MobileProviders } from '../providers/mobile-providers';

export const account: User = {
  id: '11111111-1111-4111-8111-111111111111',
  displayName: 'Pessoa Real',
  email: 'real@exemplo.invalid',
  isModerator: false,
};

/** Sessão de mentira da API real; sobrescreva o que o teste precisa observar. */
export function fakeSession(overrides: Partial<SessionApi> = {}) {
  return {
    me: jest.fn(async () => account as User | null),
    signIn: jest.fn(async () => account),
    signUp: jest.fn(async () => account),
    signOut: jest.fn(async () => undefined),
    requestPasswordReset: jest.fn(async () => undefined),
    resetPassword: jest.fn(async () => undefined),
    ...overrides,
  } satisfies SessionApi;
}

/** Renderiza no modo real, sem servidor simulado. */
export async function renderRealApp(ui: ReactElement, overrides: Partial<SessionApi> = {}) {
  const session = fakeSession(overrides);
  const view = await render(
    <MobileProviders mode="real" session={session}>
      {ui}
    </MobileProviders>,
  );
  return { session, ...view };
}
