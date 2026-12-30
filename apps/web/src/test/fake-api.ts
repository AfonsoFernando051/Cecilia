/** Respostas da API de mentira dos testes de modo real, por `MÉTODO /caminho`. */
import type { AuthorizedRequests } from '@missa/api-client/http';
import { ENTITLEMENTS } from '@missa/domain';
import { sha256Hex } from '@missa/sync';
import { vi } from 'vitest';

export const realMinistry = { id: 'm1', name: 'Coro real', kind: 'group' };

export const realEvent = {
  id: 'e1',
  ministryId: 'm1',
  type: 'mass',
  title: 'Missa da API',
  startsAt: '2027-01-10T13:00:00.000Z',
  endDate: null,
  endTime: null,
  timezone: 'America/Sao_Paulo',
  location: 'Matriz da API',
  status: 'scheduled',
  version: 1,
};

export const realDay = {
  date: '2027-01-10',
  region: 'geral',
  celebration: 'Batismo do Senhor',
  season: 'christmas',
  color: 'white',
  gloria: true,
  source: {
    name: 'Calendário Romano Geral, calculado',
    version: 'calculo-1',
    isMock: false,
    reviewed: false,
  },
};

export const realSong = {
  id: 's1',
  title: 'Caminho da API',
  artist: 'Autor da API',
  status: 'published',
  links: { youtube: null, spotify: null },
  tags: { moments: ['entrance'], seasons: [], themes: [], genres: [], celebrations: [] },
};

export const realVersion = {
  id: 'v1',
  songId: 's1',
  revision: 1,
  chordPro: '{title: Caminho da API}\n[G]Luz da [D]API',
  originalKey: 'G',
  createdAt: '2026-11-01T12:00:00.000Z',
  status: 'published',
};

export const pendingSong = {
  id: 's2',
  title: 'Cifra enviada',
  artist: 'Autor da API',
  status: 'pending',
  links: { youtube: null, spotify: null },
  tags: { moments: ['entrance'], seasons: [], themes: [], genres: [], celebrations: [] },
};

export const pendingVersion = {
  id: 'v2',
  songId: 's2',
  revision: 1,
  chordPro: '[G]Letra enviada',
  originalKey: 'G',
  createdAt: '2026-12-01T12:00:00.000Z',
  status: 'pending',
};

const entry = {
  itemKey: 'k1',
  songId: 's1',
  songVersionId: 'v1',
  moment: 'entrance',
  momentName: null,
  eventKey: 'G',
};

/** Repertório editável por quem é da coordenação, ainda vazio. */
export const emptySetlist = {
  eventId: 'e1',
  draft: { items: [] },
  draftVersion: 1,
  published: null,
  canEdit: true,
  canPublish: true,
};

const revision = {
  id: 'r1',
  number: 1,
  items: [entry],
  publishedAt: '2026-12-01T12:00:00.000Z',
  publishedBy: 'u1',
};

/** Repertório publicado, com a revisão que o servidor entrega para baixar. */
export const publishedSetlist = {
  ...emptySetlist,
  draft: { items: [entry] },
  draftVersion: 2,
  published: revision,
};

const capabilities = ['manage_members', 'manage_events', 'manage_setlists', 'publish_setlists'];

/** A conta dos testes de modo real, como membro da coordenação. */
const member = {
  id: 'mb1',
  userId: '11111111-1111-4111-8111-111111111111',
  displayName: 'Pessoa Real',
  roleId: 'r1',
  status: 'active',
};

/** O pacote offline da revisão publicada, com o SHA-256 que o servidor calcula. */
export const offlinePackage = {
  manifest: {
    eventId: 'e1',
    eventTitle: 'Missa da API',
    revision: 1,
    validUntil: '2099-01-01T00:00:00.000Z',
    items: [
      {
        itemKey: 'k1',
        songVersionId: 'v1',
        hash: sha256Hex(realVersion.chordPro),
        songTitle: 'Caminho da API',
        originalKey: 'G',
        eventKey: 'G',
        moment: 'entrance' as const,
        momentName: null,
      },
    ],
  },
  payloads: { v1: realVersion.chordPro },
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
  'GET /ministries/m1/locations': { status: 200, body: [] },
  'GET /songs': { status: 200, body: { items: [realSong], page: 1, pageSize: 20, total: 1 } },
  'GET /songs/s1': {
    status: 200,
    body: {
      song: realSong,
      versions: [realVersion],
      latest: realVersion,
      proposed: null,
      rejected: null,
      canPropose: false,
      reportedByMe: false,
    },
  },
  'GET /songs/s1/versions/v1': { status: 200, body: realVersion },
  'POST /songs/submissions': { status: 201, body: { ...realSong, status: 'pending' } },
  'GET /moderation/queue': {
    status: 200,
    body: {
      submissions: [
        {
          kind: 'new-song',
          song: pendingSong,
          version: pendingVersion,
          authorName: 'Autora da API',
        },
      ],
      reports: [],
      history: [],
    },
  },
  'GET /moderation/songs/s2': {
    status: 200,
    body: {
      song: pendingSong,
      authorName: 'Autora da API',
      ownSubmission: false,
      published: null,
      pending: pendingVersion,
      reports: [],
    },
  },
  'POST /moderation/submissions/v2/decision': { status: 204, body: undefined },
  'GET /events/e1/setlist': { status: 200, body: emptySetlist },
  'PUT /events/e1/setlist/draft': {
    status: 200,
    body: { ...emptySetlist, draft: { items: [entry] }, draftVersion: 2 },
  },
  'POST /events/e1/setlist/publish': { status: 200, body: publishedSetlist },
  'GET /liturgy/days/2027-01-10': { status: 200, body: realDay },
  'GET /liturgy/suggestions': { status: 200, body: [{ song: realSong, reasons: ['moment'] }] },
  'GET /events/e1/offline-manifest': { status: 200, body: offlinePackage },
  'POST /ministries/m1/events': { status: 201, body: realEvent },
  'GET /events/e1': { status: 200, body: realEvent },
  'POST /events/e1/cancel': { status: 200, body: { ...realEvent, status: 'cancelled' } },
  // Toda conta está no gratuito, com todos os direitos (BR47, ADR-046).
  'GET /me/entitlements': {
    status: 200,
    body: { planId: 'free', entitlements: [...ENTITLEMENTS] },
  },
  // Conta que nunca escolheu: o servidor responde os padrões (BR44).
  'GET /me/roster-invitations': { status: 200, body: [] },
  'GET /me/notification-preferences': {
    status: 200,
    body: {
      setlist: { enabled: true, leadDays: 3, repeatHours: 24 },
      start: { enabled: true, leadMinutes: 60 },
    },
  },
  'GET /push/config': { status: 200, body: { channels: ['android'], webPushPublicKey: 'AQID' } },
  'GET /push/subscriptions/current': { status: 200, body: { active: false, expired: false } },
  'POST /push/subscriptions': { status: 204, body: undefined },
  'PUT /push/subscriptions/current': { status: 200, body: { active: true } },
  'DELETE /push/subscriptions/current': { status: 204, body: undefined },
};

export function fakeApi(replies: Partial<typeof defaults> = {}) {
  const routes = { ...defaults, ...replies };
  return vi.fn<AuthorizedRequests['send']>(async (path, request) => {
    const route = `${request?.method ?? 'GET'} ${path}`;
    // Buscas e sugestões variam com o que é pedido: vale a rota sem a consulta.
    const known = routes[route] ?? routes[route.split('?')[0] ?? route];
    return known ?? { status: 404, body: undefined };
  });
}
