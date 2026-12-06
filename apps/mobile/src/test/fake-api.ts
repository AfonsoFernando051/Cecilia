/** Respostas da API de mentira dos testes de modo real, por `MÉTODO /caminho`. */
import type { AuthorizedRequests } from '@missa/api-client/http';

export const realMinistry = { id: 'm1', name: 'Coro real' };

export const realEvent = {
  id: 'e1',
  ministryId: 'm1',
  type: 'mass',
  title: 'Missa da API',
  startsAt: '2027-01-10T13:00:00.000Z',
  timezone: 'America/Sao_Paulo',
  location: 'Matriz da API',
  status: 'scheduled',
  version: 1,
};

const capabilities = ['manage_members', 'manage_events'];

/** A conta dos testes de modo real, como membro da coordenação. */
const member = {
  id: 'mb1',
  userId: '11111111-1111-4111-8111-111111111111',
  displayName: 'Pessoa Real',
  roleId: 'r1',
  status: 'active',
};

const defaults: Record<string, { status: number; body: unknown }> = {
  'GET /ministries': {
    status: 200,
    body: [{ ministry: realMinistry, roleName: 'Coordenação', capabilities, memberCount: 1 }],
  },
  'POST /ministries': { status: 201, body: realMinistry },
  'GET /ministries/m1': {
    status: 200,
    body: {
      ministry: realMinistry,
      members: [member],
      roles: [{ id: 'r1', name: 'Coordenação', capabilities }],
      invitations: [],
      myCapabilities: capabilities,
    },
  },
  'GET /ministries/m1/events': { status: 200, body: [realEvent] },
  'GET /ministries/m1/locations?search=': { status: 200, body: [] },
  'POST /ministries/m1/events': { status: 201, body: realEvent },
  'GET /events/e1': { status: 200, body: realEvent },
  'POST /events/e1/cancel': { status: 200, body: { ...realEvent, status: 'cancelled' } },
};

export function fakeApi(replies: Partial<typeof defaults> = {}) {
  const routes = { ...defaults, ...replies };
  return jest.fn<ReturnType<AuthorizedRequests['send']>, Parameters<AuthorizedRequests['send']>>(
    async (path, request) => {
      const route = `${request?.method ?? 'GET'} ${path}`;
      // A busca de locais varia com o que é digitado.
      const known = routes[route] ?? routes[route.replace(/search=.*/, 'search=')];
      return known ?? { status: 404, body: undefined };
    },
  );
}
