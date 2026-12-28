import { describe, expect, it } from 'vitest';
import { createHttpEventGuestsApi } from './event-guests';
import { BASE_URL, fakeServer } from './fake-server';
import { createSender } from './http';

const host = { name: 'Ministério Exemplo', personal: false };
const shown = {
  title: 'Missa das 10h',
  type: 'mass',
  startsAt: '2026-12-06T13:00:00.000Z',
  endDate: null,
  endTime: null,
  timezone: 'America/Sao_Paulo',
  location: 'Matriz',
};
const event = { ...shown, id: 'e1', ministryId: 'm1', status: 'scheduled', version: 1 };

function setup(routes: Parameters<typeof fakeServer>[0]) {
  const server = fakeServer(routes);
  const send = createSender({ baseUrl: BASE_URL, fetch: server.fetch }, 'omit');
  return { server, api: createHttpEventGuestsApi(send, send) };
}

describe('event guests over HTTP (BR62)', () => {
  it('invites, lists, stops the links and takes a guest out', async () => {
    const guests = { activeLinks: 1, guests: [{ userId: 'u1', displayName: 'Bia' }] };
    const { api } = setup({
      'POST /events/e1/guest-links': { status: 201, body: { code: 'c0de' } },
      'GET /events/e1/guests': { status: 200, body: guests },
      'DELETE /events/e1/guest-links': { status: 204 },
      'DELETE /events/e1/guests/u1': { status: 204 },
    });

    await expect(api.createLink('e1')).resolves.toEqual({ code: 'c0de' });
    await expect(api.of('e1')).resolves.toEqual(guests);
    await expect(api.stopLinks('e1')).resolves.toBeUndefined();
    await expect(api.remove('e1', 'u1')).resolves.toBeUndefined();
  });

  it('opens an invitation, accepts it and lists the events of the guest', async () => {
    const { api } = setup({
      'GET /event-invitations/c0de': { status: 200, body: { host, event: shown } },
      'POST /event-invitations/c0de/accept': { status: 200, body: event },
      'GET /me/guest-events': { status: 200, body: [{ event, host }] },
    });

    await expect(api.preview('c0de')).resolves.toEqual({ host, event: shown });
    await expect(api.accept('c0de')).resolves.toEqual(event);
    await expect(api.mine()).resolves.toEqual([{ event, host }]);
  });

  it('tells the reason of a refusal', async () => {
    const { api } = setup({
      'POST /event-invitations/c0de/accept': { status: 409, body: { message: 'event-over' } },
    });

    await expect(api.accept('c0de')).rejects.toMatchObject({
      kind: 'conflict',
      message: 'event-over',
    });
  });
});
