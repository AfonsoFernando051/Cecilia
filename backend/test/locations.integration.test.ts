import { locationKey, type MinistryEvent } from '@missa/domain';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness';
import { ministryFixtures } from './ministry-fixtures';

let api: Harness;
const { account, createMinistry, ministryWith } = ministryFixtures(() => api);

beforeAll(async () => {
  api = await startHarness();
}, 30_000);

afterAll(async () => {
  await api?.stop();
});

const eventAt = (location: string) => ({
  type: 'mass',
  title: 'Missa das 10h',
  startsAt: '2027-01-10T10:00:00-03:00',
  timezone: 'America/Sao_Paulo',
  location,
});

const create = (token: string, ministryId: string, location: string) =>
  api.request(`/ministries/${ministryId}/events`, token, { body: eventAt(location) });

async function created(token: string, ministryId: string, location: string) {
  const response = await create(token, ministryId, location);
  expect(response.status).toBe(201);
  return (await response.json()) as MinistryEvent;
}

function update(token: string, event: MinistryEvent, location: string, version = event.version) {
  const { title, startsAt, timezone } = event;
  return api.request(`/events/${event.id}`, token, {
    method: 'PATCH',
    body: { title, startsAt, timezone, location },
    headers: { 'if-match': `"${version}"` },
  });
}

const suggest = (token: string, ministryId: string, search = '') =>
  api.request(`/ministries/${ministryId}/locations?search=${encodeURIComponent(search)}`, token);

async function suggestions(token: string, ministryId: string, search = '') {
  const response = await suggest(token, ministryId, search);
  expect(response.status).toBe(200);
  return (await response.json()) as { id: string; name: string }[];
}

const names = async (token: string, ministryId: string, search = '') =>
  (await suggestions(token, ministryId, search)).map((location) => location.name);

const recorded = async (ministryId: string) => {
  const { rows } = await api.database.query<{ id: string; name: string }>(
    'SELECT id, name FROM locations WHERE ministry_id = $1 ORDER BY name',
    [ministryId],
  );
  return rows;
};

const linkOf = async (eventId: string) => {
  const { rows } = await api.database.query<{ locationId: string }>(
    'SELECT location_id AS "locationId" FROM events WHERE id = $1',
    [eventId],
  );
  return rows[0]?.locationId;
};

async function ownMinistry() {
  const admin = await account();
  const ministry = await createMinistry(admin.token);
  return { token: admin.token, ministryId: ministry.id };
}

describe('saving an event', () => {
  it('records a new place of the ministry and links the event to it', async () => {
    const { token, ministryId } = await ownMinistry();

    const event = await created(token, ministryId, '  Salão paroquial ');

    expect(event.location).toBe('Salão paroquial');
    const [location, ...others] = await recorded(ministryId);
    expect(others).toEqual([]);
    expect(location?.name).toBe('Salão paroquial');
    expect(await linkOf(event.id)).toBe(location?.id);
  });

  it('suggests the place and reuses it in the next event', async () => {
    const { token, ministryId } = await ownMinistry();
    const first = await created(token, ministryId, 'Capela São José');

    const [suggestion] = await suggestions(token, ministryId, 'cap');
    const second = await created(token, ministryId, suggestion?.name ?? '');

    expect(suggestion?.name).toBe('Capela São José');
    expect(await linkOf(second.id)).toBe(await linkOf(first.id));
    expect(await recorded(ministryId)).toHaveLength(1);
  });

  it('reuses the place when only case, accents or spaces differ, keeping its name', async () => {
    const { token, ministryId } = await ownMinistry();
    await created(token, ministryId, 'Salão paroquial');

    const again = await created(token, ministryId, 'SALAO   PAROQUIAL');

    expect(again.location).toBe('Salão paroquial');
    expect(await recorded(ministryId)).toHaveLength(1);
  });

  it('tells apart two places with the same name by what the person adds', async () => {
    const { token, ministryId } = await ownMinistry();

    await created(token, ministryId, 'Salão paroquial — Centro');
    await created(token, ministryId, 'Salão paroquial — Santa Luzia');

    expect(await names(token, ministryId, 'salao paroquial')).toEqual([
      'Salão paroquial — Centro',
      'Salão paroquial — Santa Luzia',
    ]);
  });

  it('creates a single record when the same new place is saved at the same time', async () => {
    const { token, ministryId } = await ownMinistry();
    const spellings = ['Igreja nova', 'igreja nova', 'IGREJA NOVA', 'Igreja  nova', 'Igreja nova'];

    const events = await Promise.all(
      spellings.map((spelling) => created(token, ministryId, spelling)),
    );

    const [location, ...others] = await recorded(ministryId);
    expect(others).toEqual([]);
    const links = await Promise.all(events.map((event) => linkOf(event.id)));
    expect(new Set(links)).toEqual(new Set([location?.id]));
    expect(new Set(events.map((event) => event.location))).toEqual(new Set([location?.name]));
  });

  it('records nothing when the event is not saved', async () => {
    const { token, ministryId } = await ownMinistry();
    const event = await created(token, ministryId, 'Matriz');

    const stale = await update(token, event, 'Local de uma edição vencida', event.version + 1);
    const invalid = await api.request(`/ministries/${ministryId}/events`, token, {
      body: { ...eventAt('Local de um envio inválido'), title: ' ' },
    });

    expect([stale.status, invalid.status]).toEqual([412, 400]);
    expect((await recorded(ministryId)).map((location) => location.name)).toEqual(['Matriz']);
  });
});

describe('editing the place of an event', () => {
  it('answers everyone when as many saves as database connections lose the same race', async () => {
    const { token, ministryId } = await ownMinistry();
    const event = await created(token, ministryId, 'Matriz');
    const connections = 10;
    const waiting = async () => {
      const { rows } = await api.database.query<{ total: number }>(
        `SELECT count(*)::int AS total FROM pg_stat_activity
         WHERE wait_event_type = 'Lock' AND query LIKE '%UPDATE events%'`,
      );
      return rows[0]?.total;
    };

    // Segura a linha do evento: todas as gravações ficam dentro da transação ao mesmo tempo.
    const holder = await api.database.connect();
    await holder.query('BEGIN');
    await holder.query('UPDATE events SET version = version + 0 WHERE id = $1', [event.id]);
    const responses = Promise.all(
      Array.from({ length: connections }, (_, index) => update(token, event, `Capela ${index}`)),
    );
    await expect.poll(waiting, { timeout: 4_000 }).toBe(connections);
    await holder.query('UPDATE events SET version = version + 1 WHERE id = $1', [event.id]);
    await holder.query('COMMIT');
    holder.release();

    expect((await responses).map((response) => response.status)).toEqual(
      Array<number>(connections).fill(412),
    );
    expect(await recorded(ministryId)).toHaveLength(1);
  }, 30_000);

  it('moves only that event, without renaming the shared record', async () => {
    const { token, ministryId } = await ownMinistry();
    const first = await created(token, ministryId, 'Matriz');
    const second = await created(token, ministryId, 'Matriz');
    const original = await linkOf(first.id);

    const response = await update(token, second, 'Matriz de Santa Luzia');

    expect(response.status).toBe(200);
    expect(await linkOf(second.id)).not.toBe(original);
    expect(await linkOf(first.id)).toBe(original);
    expect((await recorded(ministryId)).map((location) => location.name)).toEqual([
      'Matriz',
      'Matriz de Santa Luzia',
    ]);
  });

  it('stops suggesting a place that no event uses anymore', async () => {
    const { token, ministryId } = await ownMinistry();
    const event = await created(token, ministryId, 'Matirz');

    await update(token, event, 'Matriz');

    expect(await names(token, ministryId)).toEqual(['Matriz']);
  });
});

describe('searching places', () => {
  it('ignores case and accents, and shows those starting with the text first', async () => {
    const { token, ministryId } = await ownMinistry();
    for (const name of ['Salão paroquial', 'Capela do Salão', 'Matriz']) {
      await created(token, ministryId, name);
    }

    expect(await names(token, ministryId, 'SALAO')).toEqual(['Salão paroquial', 'Capela do Salão']);
    expect(await names(token, ministryId)).toEqual([
      'Capela do Salão',
      'Matriz',
      'Salão paroquial',
    ]);
  });

  it('treats wildcard characters as ordinary text and returns at most 8 places', async () => {
    const { token, ministryId } = await ownMinistry();
    for (let number = 1; number <= 9; number += 1) {
      await created(token, ministryId, `Sala ${number}`);
    }

    expect(await names(token, ministryId, '%')).toEqual([]);
    expect(await names(token, ministryId, '_')).toEqual([]);
    expect(await names(token, ministryId, 'sala')).toHaveLength(8);
  });

  it('matches the rule the apps use for comparison', async () => {
    const samples = [
      '  Salão   Paroquial ',
      'IGREJA São João — Centro',
      'Çedilha & pingüim',
      // Texto colado de outros apps traz espaços que não são o comum.
      'Salão\u00a0paroquial\u2003Centro\u202f2',
      'Capela\tde\nSanta Luzia',
      // Marca fora da faixa dos acentos latinos.
      'Sala \u05e2\u05b4',
    ];

    const { rows } = await api.database.query<{ key: string }>(
      'SELECT location_key(name) AS key FROM unnest($1::text[]) AS name',
      [samples],
    );

    expect(rows.map((row) => row.key)).toEqual(samples.map(locationKey));
  });
});

describe('places belong to one ministry', () => {
  it('keeps the places of a ministry away from another, even with the same name', async () => {
    const first = await ownMinistry();
    const second = await ownMinistry();
    const theirs = await created(first.token, first.ministryId, 'Salão paroquial');

    expect(await names(second.token, second.ministryId)).toEqual([]);
    const mine = await created(second.token, second.ministryId, 'Salão paroquial');

    expect(await linkOf(mine.id)).not.toBe(await linkOf(theirs.id));
    expect((await suggest(second.token, first.ministryId)).status).toBe(403);
  });

  it('is offered only to those who can manage events', async () => {
    const { admin, guest, ministry } = await ministryWith('Músicos');
    await created(admin.token, ministry.id, 'Matriz');

    expect((await suggest(guest.token, ministry.id)).status).toBe(403);
    expect((await suggest(admin.token, ministry.id, 'x'.repeat(201))).status).toBe(400);
  });

  it('refuses in the database an event linked to another ministry’s place', async () => {
    const first = await ownMinistry();
    const second = await ownMinistry();
    await created(first.token, first.ministryId, 'Matriz');
    const event = await created(second.token, second.ministryId, 'Capela');
    const [foreign] = await recorded(first.ministryId);

    await expect(
      api.database.query('UPDATE events SET location_id = $2 WHERE id = $1', [
        event.id,
        foreign?.id,
      ]),
    ).rejects.toThrow(/foreign key/i);
  });
});
