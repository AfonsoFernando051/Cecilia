import type { SessionApi } from '@missa/api-client';
import { createRealApiClient, type AuthorizedRequests } from '@missa/api-client/http';
import type { User } from '@missa/domain';
import { vi } from 'vitest';

export const realAccount: User = {
  id: 'u1',
  displayName: 'Pessoa Real',
  email: 'real@exemplo.invalid',
  isModerator: false,
  isAdmin: false,
};

export const realMinistry = {
  ministry: { id: 'm1', name: 'Coro real', kind: 'group' },
  roleName: 'Coordenação',
  capabilities: ['manage_events'],
  memberCount: 1,
};

type Send = AuthorizedRequests['send'];

/** Serviços do modo real sobre uma sessão de mentira, que responde o que o teste definir. */
export function realServices({
  me = async () => realAccount,
  send = async () => ({ status: 200, body: [realMinistry] }),
}: { me?: SessionApi['me']; send?: Send } = {}) {
  const listeners = new Set<() => void>();
  const asked = vi.fn(send);
  const session = {
    me,
    send: asked,
    sendPublic: asked,
    onEnded: (listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  } as unknown as SessionApi & AuthorizedRequests;
  return {
    services: { api: createRealApiClient(session), apiMode: 'real' as const },
    asked,
    endSession: () => listeners.forEach((listener) => listener()),
  };
}
