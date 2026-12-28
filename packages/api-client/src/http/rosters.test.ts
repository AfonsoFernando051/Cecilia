import { describe, expect, it } from 'vitest';
import { BASE_URL, fakeServer } from './fake-server';
import { createSender } from './http';
import { createHttpRostersApi } from './rosters';

const entry = {
  userId: 'u1',
  displayName: 'Bruno',
  functions: ['voice'],
  customFunctions: ['Sanfona'],
  answer: 'not_going',
  reason: 'Viagem',
};
const roster = { entries: [entry], usedFunctions: ['Sanfona'] };
const event = {
  id: 'e1',
  ministryId: 'm1',
  type: 'mass',
  title: 'Missa',
  startsAt: '2027-01-10T20:00:00.000Z',
  endDate: null,
  endTime: null,
  timezone: 'America/Sao_Paulo',
  location: 'Matriz',
  status: 'scheduled',
  version: 1,
};

function setup(routes: Parameters<typeof fakeServer>[0]) {
  const server = fakeServer(routes);
  const send = createSender({ baseUrl: BASE_URL, fetch: server.fetch }, 'omit');
  return { server, api: createHttpRostersApi(send) };
}

describe('the roster over HTTP (ADR-054)', () => {
  it('reads and changes who is on it', async () => {
    const ok = { status: 200, body: roster };
    const { server, api } = setup({
      'GET /events/e1/roster': ok,
      'PUT /events/e1/roster/u1': ok,
      'DELETE /events/e1/roster/u1': ok,
      'PUT /events/e1/roster-answer': ok,
    });
    const functions = { functions: ['voice'], customFunctions: ['Sanfona'] } as const;

    expect(await api.get('e1')).toEqual(roster);
    expect(await api.assign('e1', 'u1', functions)).toEqual(roster);
    expect(await api.remove('e1', 'u1')).toEqual(roster);
    expect(await api.answer('e1', { answer: 'not_going', reason: 'Viagem' })).toEqual(roster);

    expect(server.calls.map(({ body }) => body)).toEqual([
      undefined,
      functions,
      undefined,
      { answer: 'not_going', reason: 'Viagem' },
    ]);
  });

  it('leaves out a function this version does not know, instead of failing', async () => {
    const { api } = setup({
      'GET /events/e1/roster': {
        status: 200,
        body: { ...roster, entries: [{ ...entry, functions: ['voice', 'harp'] }] },
      },
    });

    expect((await api.get('e1')).entries[0]?.functions).toEqual(['voice']);
  });

  it('lists what waits for an answer', async () => {
    const invitation = { event, functions: ['guitar'], customFunctions: [] };
    const { api } = setup({
      'GET /me/roster-invitations': { status: 200, body: [invitation] },
    });

    expect(await api.pending()).toEqual([invitation]);
  });
});
