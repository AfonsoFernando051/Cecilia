import { describe, expect, it } from 'vitest';
import { BASE_URL, fakeServer } from './fake-server';
import { createSender } from './http';
import { createHttpRecurrencesApi } from './recurrences';

const recurrence = {
  id: 'r1',
  ministryId: 'm1',
  type: 'mass',
  title: 'Missa de sexta',
  location: 'Matriz',
  timezone: 'America/Sao_Paulo',
  startTime: '17:00',
  rule: {
    startsOn: '2027-01-01',
    pattern: { frequency: 'weekly', interval: 1, weekdays: [5] },
    end: { kind: 'never' },
  },
  endedAt: null,
  version: 1,
};
const fridays = {
  startsOn: '2027-01-01',
  pattern: { frequency: 'weekly', interval: 1, weekdays: [5] },
  end: { kind: 'never' },
} as const;
const occurrence = {
  id: 'e1',
  ministryId: 'm1',
  seriesId: 'e1',
  recurrenceId: 'r1',
  type: 'mass',
  title: 'Missa de sexta',
  startsAt: '2027-01-01T20:00:00.000Z',
  endDate: null,
  endTime: null,
  timezone: 'America/Sao_Paulo',
  location: 'Matriz',
  status: 'scheduled',
  finishedAt: null,
  version: 1,
};

function setup(routes: Parameters<typeof fakeServer>[0]) {
  const server = fakeServer(routes);
  const send = createSender({ baseUrl: BASE_URL, fetch: server.fetch }, 'omit');
  return { server, api: createHttpRecurrencesApi(send) };
}

describe('recurrences over HTTP', () => {
  it('lists the recurrences of a ministry and reads one of them', async () => {
    const { api } = setup({
      'GET /ministries/m1/recurrences': { status: 200, body: [recurrence] },
      'GET /recurrences/r1': { status: 200, body: recurrence },
    });

    await expect(api.list('m1')).resolves.toEqual([recurrence]);
    await expect(api.get('r1')).resolves.toEqual(recurrence);
  });

  it('reads every kind of pattern and end', async () => {
    const monthly = {
      ...recurrence,
      rule: {
        startsOn: '2027-01-03',
        pattern: { frequency: 'monthly-weekday', interval: 2, monthWeek: -1, weekday: 0 },
        end: { kind: 'count', count: 6 },
      },
    };
    const byDay = {
      ...recurrence,
      rule: {
        ...recurrence.rule,
        pattern: { frequency: 'monthly-day', interval: 1, monthDay: 15 },
        end: { kind: 'until', until: '2027-12-31' },
      },
    };
    const { api } = setup({
      'GET /ministries/m1/recurrences': { status: 200, body: [monthly, byDay] },
    });

    await expect(api.list('m1')).resolves.toEqual([monthly, byDay]);
  });

  it('refuses a pattern it does not know', async () => {
    const strange = {
      ...recurrence,
      rule: { ...recurrence.rule, pattern: { frequency: 'hourly', interval: 1 } },
    };
    const { api } = setup({ 'GET /recurrences/r1': { status: 200, body: strange } });

    await expect(api.get('r1')).rejects.toMatchObject({ kind: 'server' });
  });

  it('creates a recurrence in the ministry of the path and reads the first occurrence', async () => {
    const { api, server } = setup({
      'POST /ministries/m1/recurrences': {
        status: 201,
        body: { recurrence, firstOccurrence: occurrence },
      },
    });
    const { type, title, location, timezone, startTime, rule } = recurrence;
    const fields = { title, location, timezone, startTime, rule };

    await expect(
      api.create({ ...fields, type: 'mass', ministryId: 'm1', rule: fridays }),
    ).resolves.toEqual({ recurrence, firstOccurrence: occurrence });

    expect(server.calls[0]?.body).toEqual({ ...fields, type });
  });

  it('changes and ends a recurrence from the version the person opened', async () => {
    const changed = { recurrence: { ...recurrence, id: 'r2' }, releasedCount: 1 };
    const { api, server } = setup({
      'POST /recurrences/r1/changes': { status: 200, body: changed },
      'POST /recurrences/r1/end': { status: 200, body: { recurrence, releasedCount: 0 } },
    });
    const change = {
      fromDate: '2027-01-15',
      title: 'Missa de sexta à noite',
      location: 'Matriz',
      timezone: 'America/Sao_Paulo',
      startTime: '19:00',
      pattern: fridays.pattern,
      end: fridays.end,
    } as const;

    await expect(api.change('r1', change, 3)).resolves.toEqual(changed);
    await expect(api.end('r1', '2027-01-15', 4)).resolves.toEqual({
      recurrence,
      releasedCount: 0,
    });

    expect(server.calls[0]).toMatchObject({ body: change, headers: { 'if-match': '"3"' } });
    expect(server.calls[1]).toMatchObject({
      body: { fromDate: '2027-01-15' },
      headers: { 'if-match': '"4"' },
    });
  });
});
