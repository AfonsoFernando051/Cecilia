import { describe, expect, it } from 'vitest';
import { createHttpEventsApi } from './events';
import { BASE_URL, fakeServer } from './fake-server';
import { createSender } from './http';

const event = {
  id: 'e1',
  ministryId: 'm1',
  type: 'mass',
  title: 'Missa das 10h',
  startsAt: '2027-01-10T13:00:00.000Z',
  endDate: null,
  endTime: null,
  timezone: 'America/Sao_Paulo',
  location: 'Matriz',
  status: 'scheduled',
  version: 2,
};
const fields = {
  title: event.title,
  startsAt: event.startsAt,
  endDate: event.endDate,
  endTime: null,
  timezone: event.timezone,
  location: event.location,
};

function setup(routes: Parameters<typeof fakeServer>[0]) {
  const server = fakeServer(routes);
  const send = createSender({ baseUrl: BASE_URL, fetch: server.fetch }, 'omit');
  return { server, api: createHttpEventsApi(send) };
}

describe('events over HTTP', () => {
  it('lists the events of a ministry and reads one of them', async () => {
    const { api } = setup({
      'GET /ministries/m1/events': { status: 200, body: [event] },
      'GET /events/e1': { status: 200, body: event },
    });

    await expect(api.list('m1')).resolves.toEqual([event]);
    await expect(api.get('e1')).resolves.toEqual(event);
  });

  it('reads the recurrence an occurrence came from, and its absence in a standalone event', async () => {
    const occurrence = { ...event, recurrenceId: 'r1', recurrenceDate: '2027-01-15' };
    const standalone = { ...event, id: 'e2', recurrenceId: null, recurrenceDate: null };
    const { api } = setup({
      'GET /ministries/m1/events': { status: 200, body: [occurrence, standalone] },
    });

    await expect(api.list('m1')).resolves.toEqual([occurrence, standalone]);
  });

  it('creates an event in the ministry of the path, without repeating it in the body', async () => {
    const { api, server } = setup({
      'POST /ministries/m1/events': { status: 201, body: event },
    });

    await expect(api.create({ ...fields, type: 'mass', ministryId: 'm1' })).resolves.toEqual(event);

    expect(server.calls[0]?.body).toEqual({ ...fields, type: 'mass' });
  });

  it('sends and reads the end date of a retreat', async () => {
    const retreat = { ...event, type: 'retreat', endDate: '2027-01-12' };
    const { api, server } = setup({
      'POST /ministries/m1/events': { status: 201, body: retreat },
    });
    const input = { ...fields, endDate: '2027-01-12', type: 'retreat' as const, ministryId: 'm1' };

    await expect(api.create(input)).resolves.toEqual(retreat);

    expect(server.calls[0]?.body).toEqual({ ...fields, endDate: '2027-01-12', type: 'retreat' });
  });

  it('creates the other dates of the same event together (BR39)', async () => {
    const { api, server } = setup({
      'POST /ministries/m1/events': { status: 201, body: event },
    });
    const sunday = { startsAt: '2027-01-11T13:00:00.000Z', endDate: null, endTime: null };

    await api.create({ ...fields, type: 'mass', ministryId: 'm1', otherDates: [sunday] });

    expect(server.calls[0]?.body).toEqual({ ...fields, type: 'mass', otherDates: [sunday] });
  });

  it('does not mention other dates of an event without them, for older servers', async () => {
    const { api, server } = setup({
      'POST /ministries/m1/events': { status: 201, body: event },
    });

    await api.create({ ...fields, type: 'mass', ministryId: 'm1', otherDates: [] });

    expect(server.calls[0]?.body).toEqual({ ...fields, type: 'mass' });
  });

  it('adds a date to an event and reads the new one, joined to the first', async () => {
    const added = { ...event, id: 'e2', seriesId: 'e1', version: 1 };
    const { api, server } = setup({ 'POST /events/e1/dates': { status: 201, body: added } });
    const july = { startsAt: '2027-07-10T13:00:00.000Z', endDate: null, endTime: null };

    await expect(api.addDate('e1', { ...july, title: 'Não vai' } as typeof july)).resolves.toEqual(
      added,
    );

    expect(server.calls[0]?.body).toEqual(july);
  });

  it('reads an event from a server that does not know about several dates', async () => {
    const { api } = setup({ 'GET /events/e1': { status: 200, body: event } });

    expect(await api.get('e1')).not.toHaveProperty('seriesId');
  });

  it('updates from the version that was opened, sending only what may change', async () => {
    const { api, server } = setup({ 'PATCH /events/e1': { status: 200, body: event } });
    const input = { ...fields, type: 'rehearsal' as const };

    await api.update('e1', input, 2);

    expect(server.calls[0]?.headers['if-match']).toBe('"2"');
    expect(server.calls[0]?.body).toEqual(fields);
  });

  it('turns a rehearsal into the event it prepares, whose type the server decides', async () => {
    const { api, server } = setup({ 'POST /events/e1/conversion': { status: 200, body: event } });
    const input = { ...fields, type: 'wedding' as const };

    await expect(api.convertRehearsal('e1', input, 2)).resolves.toEqual(event);

    expect(server.calls[0]?.headers['if-match']).toBe('"2"');
    expect(server.calls[0]?.body).toEqual(fields);
  });

  it('cancels an event', async () => {
    const cancelled = { ...event, status: 'cancelled' };
    const { api } = setup({ 'POST /events/e1/cancel': { status: 200, body: cancelled } });

    await expect(api.cancel('e1')).resolves.toEqual(cancelled);
  });

  it('finishes an event and reads when it happened', async () => {
    const finished = { ...event, finishedAt: '2026-12-13T15:00:00.000Z', version: 2 };
    const { api, server } = setup({ 'POST /events/e1/finish': { status: 200, body: finished } });

    await expect(api.finish('e1')).resolves.toEqual(finished);
    expect(server.calls[0]?.body).toBeUndefined();
  });

  it('reads an event that has not been finished, even from servers without the field', async () => {
    const { api } = setup({
      'GET /events/e1': { status: 200, body: { ...event, finishedAt: null } },
    });

    await expect(api.get('e1')).resolves.toMatchObject({ finishedAt: null });
  });

  it('asks for the places that match what was typed', async () => {
    const places = [{ id: 'l1', name: 'Salão paroquial — Centro' }];
    const { api } = setup({
      'GET /ministries/m1/locations?search=sal%C3%A3o%20%26%20%25': { status: 200, body: places },
    });

    await expect(api.suggestLocations('m1', 'salão & %')).resolves.toEqual(places);
  });

  it.each([
    [412, 'stale-event'],
    [409, 'event-cancelled'],
  ])('reports status %i (%s) as a conflict', async (status, code) => {
    const { api } = setup({ 'PATCH /events/e1': { status, body: { message: code } } });

    await expect(api.update('e1', fields, 1)).rejects.toMatchObject({
      kind: 'conflict',
      message: code,
    });
  });

  it.each([
    ['an unknown type', { ...event, type: 'party' }],
    ['an unknown status', { ...event, status: 'draft' }],
    ['no version', { ...event, version: undefined }],
  ])('refuses an event with %s', async (_, body) => {
    const { api } = setup({ 'GET /events/e1': { status: 200, body } });

    await expect(api.get('e1')).rejects.toMatchObject({ message: 'unexpected_response' });
  });
});
