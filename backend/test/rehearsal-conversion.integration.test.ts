/** O ensaio que vira missa, retiro ou casamento (BR77), da rota ao banco. */
import type { Roster, SetlistState, SharedSetlistDto } from '@missa/api-client';
import type { MinistryEvent } from '@missa/domain';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness';
import { errorMessage, ministryFixtures } from './ministry-fixtures';
import { item, setlistFixtures } from './setlist-fixtures';

let api: Harness;
const { ministryWith } = ministryFixtures(() => api);
const { publishedSong, publish } = setlistFixtures(() => api);

beforeAll(async () => {
  api = await startHarness();
}, 30_000);

afterAll(async () => {
  await api?.stop();
});

const DAY = 24 * 60 * 60 * 1000;
const inDays = (days: number) => new Date(Date.now() + days * DAY).toISOString();
const fieldsOf = (startsAt: string) => ({
  title: 'Ensaio de exemplo',
  startsAt,
  endDate: null as string | null,
  endTime: null as string | null,
  timezone: 'America/Sao_Paulo',
  location: 'Salão (fictício)',
});

async function rehearsalOf(startsAt = inDays(10), more: object = {}) {
  const context = await ministryWith('Músicos');
  const fields = fieldsOf(startsAt);
  const response = await api.request(
    `/ministries/${context.ministry.id}/events`,
    context.admin.token,
    { body: { type: 'rehearsal', ...fields, ...more } },
  );
  expect(response.status).toBe(201);
  return { ...context, fields, event: (await response.json()) as MinistryEvent };
}

const saveDraft = async (token: string, eventId: string, version: number, body: object) => {
  const response = await api.request(`/events/${eventId}/setlist/draft`, token, {
    method: 'PUT',
    body: { ...body },
    headers: { 'if-match': `"${version}"` },
  });
  expect(response.status).toBe(200);
};
const convert = (token: string, event: MinistryEvent, body: object, version = event.version) =>
  api.request(`/events/${event.id}/conversion`, token, {
    body: { ...body },
    headers: { 'if-match': `"${version}"` },
  });
const read = async <Body>(path: string, token: string) => {
  const response = await api.request(path, token);
  expect(response.status).toBe(200);
  return (await response.json()) as Body;
};
const setlistOf = (token: string, eventId: string) =>
  read<SetlistState>(`/events/${eventId}/setlist`, token);

const refusalOf = async (response: Response) => [response.status, await errorMessage(response)];

describe('a rehearsal that becomes the event it prepares (BR77)', () => {
  it('becomes a mass with each song in its moment, key and capo, published and shared', async () => {
    const { admin, guest, event, fields } = await rehearsalOf();
    const song = await publishedSong();
    const songs = [
      { ...item(song, 'a', 'A'), capo: 2 },
      { ...item(song, 'b'), moment: null },
    ];
    await saveDraft(admin.token, event.id, 1, {
      momentsType: 'mass',
      moments: ['entrance', 'final'],
      items: songs,
    });
    await publish(admin.token, event.id);
    const link = await api.request(`/events/${event.id}/setlist/share`, admin.token, {
      method: 'POST',
    });
    const { code } = (await link.json()) as { code: string };

    const response = await convert(admin.token, event, { ...fields, title: 'Missa de exemplo' });

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      id: event.id,
      type: 'mass',
      title: 'Missa de exemplo',
      startsAt: event.startsAt,
      version: event.version + 1,
    });
    expect(response.headers.get('etag')).toBe(`"${event.version + 1}"`);
    const state = await setlistOf(admin.token, event.id);
    expect(state.draft).toEqual({ items: songs });
    // O tipo do evento já diz os momentos: a publicação não o repete.
    expect(state.published).toMatchObject({ number: 1, items: songs });
    expect(state.published).not.toHaveProperty('momentsType');
    expect((await setlistOf(guest.token, event.id)).published?.items).toEqual(songs);
    const shared = (await (
      await api.request(`/shared-setlists/${code}`)
    ).json()) as SharedSetlistDto;
    expect(shared.event.type).toBe('mass');
    expect(shared).not.toHaveProperty('momentsType');
    // O repertório segue editável, também por um app que não conhece os momentos.
    await saveDraft(admin.token, event.id, state.draftVersion, { items: songs });
  });

  it('becomes a retreat with its empty moments, only with the day and time it ends', async () => {
    const { admin, event, fields } = await rehearsalOf('2035-01-12T22:00:00.000Z');
    await saveDraft(admin.token, event.id, 1, {
      momentsType: 'retreat',
      moments: ['Chegada', 'Partilha'],
      items: [],
    });

    expect(await refusalOf(await convert(admin.token, event, fields))).toEqual([
      400,
      'end-date-required',
    ]);
    // A recusa não deixa nada pela metade.
    expect((await setlistOf(admin.token, event.id)).draft.momentsType).toBe('retreat');

    const end = { endDate: '2035-01-14', endTime: '12:00' };
    const converted = await convert(admin.token, event, { ...fields, ...end });

    expect(await converted.json()).toMatchObject({ type: 'retreat', ...end });
    expect((await setlistOf(admin.token, event.id)).draft).toEqual({
      items: [],
      moments: ['Chegada', 'Partilha'],
    });
  });

  it('refuses a rehearsal without moments', async () => {
    const { admin, event, fields } = await rehearsalOf();

    expect(await refusalOf(await convert(admin.token, event, fields))).toEqual([
      409,
      'rehearsal-without-moments',
    ]);
  });

  it('refuses a rehearsal that has started, repeats or has several dates', async () => {
    const mass = { momentsType: 'mass', moments: ['entrance'], items: [] };
    const started = await rehearsalOf(inDays(-1));
    await saveDraft(started.admin.token, started.event.id, 1, mass);
    const several = await rehearsalOf(inDays(10), {
      otherDates: [{ startsAt: inDays(11), endDate: null, endTime: null }],
    });
    await saveDraft(several.admin.token, several.event.id, 1, mass);
    const repeating = await ministryWith('Músicos');
    const created = await api.request(
      `/ministries/${repeating.ministry.id}/recurrences`,
      repeating.admin.token,
      {
        body: {
          type: 'rehearsal',
          title: 'Ensaio que se repete',
          timezone: 'America/Sao_Paulo',
          location: 'Salão (fictício)',
          startTime: '19:00',
          rule: {
            startsOn: inDays(7).slice(0, 10),
            pattern: { frequency: 'daily', interval: 7 },
            end: { kind: 'never' },
          },
        },
      },
    );
    expect(created.status).toBe(201);
    const { firstOccurrence } = (await created.json()) as { firstOccurrence: MinistryEvent };
    await saveDraft(repeating.admin.token, firstOccurrence.id, 1, mass);

    expect(
      await refusalOf(await convert(started.admin.token, started.event, started.fields)),
    ).toEqual([409, 'rehearsal-started']);
    expect(
      await refusalOf(await convert(several.admin.token, several.event, several.fields)),
    ).toEqual([409, 'rehearsal-has-dates']);
    expect(
      await refusalOf(
        await convert(repeating.admin.token, firstOccurrence, fieldsOf(firstOccurrence.startsAt)),
      ),
    ).toEqual([409, 'rehearsal-repeats']);
  });

  it('asks for a new publication when the last one has other moments', async () => {
    const { admin, event, fields } = await rehearsalOf();
    const song = await publishedSong();
    const named = { ...item(song, 'a'), moment: null, momentName: 'Entrada' };
    await saveDraft(admin.token, event.id, 1, {
      momentsType: 'wedding',
      moments: [],
      items: [named],
    });
    await publish(admin.token, event.id);
    await saveDraft(admin.token, event.id, 2, {
      momentsType: 'mass',
      moments: ['entrance'],
      items: [item(song, 'a')],
    });

    expect(await refusalOf(await convert(admin.token, event, fields))).toEqual([
      409,
      'published-moments-differ',
    ]);

    await publish(admin.token, event.id);
    expect((await convert(admin.token, event, fields)).status).toBe(200);
  });

  it('keeps the answers of the roster, unless the day or the time changes (BR59)', async () => {
    const mass = { momentsType: 'mass', moments: ['entrance'], items: [] };
    const answerAfter = async (startsAt: (original: string) => string) => {
      const { admin, guest, event, fields } = await rehearsalOf();
      await saveDraft(admin.token, event.id, 1, mass);
      await api.request(`/events/${event.id}/roster/${guest.userId}`, admin.token, {
        method: 'PUT',
        body: { functions: ['guitar'], customFunctions: [] },
      });
      const answered = await api.request(`/events/${event.id}/roster-answer`, guest.token, {
        method: 'PUT',
        body: { answer: 'going' },
      });
      expect(answered.status).toBeLessThan(300);
      const converted = await convert(admin.token, event, {
        ...fields,
        startsAt: startsAt(event.startsAt),
      });
      expect(converted.status).toBe(200);
      const { entries } = await read<Roster>(`/events/${event.id}/roster`, admin.token);
      return entries[0]?.answer;
    };

    expect(await answerAfter((original) => original)).toBe('going');
    expect(await answerAfter(() => inDays(12))).toBe('pending');
  });

  it('is for who manages events, from the version they opened', async () => {
    const { admin, guest, event, fields } = await rehearsalOf();
    await saveDraft(admin.token, event.id, 1, {
      momentsType: 'mass',
      moments: ['entrance'],
      items: [],
    });
    const stranger = await ministryWith('Músicos');

    expect((await convert(guest.token, event, fields)).status).toBe(403);
    expect((await convert(stranger.admin.token, event, fields)).status).toBe(403);
    const blind = await api.request(`/events/${event.id}/conversion`, admin.token, {
      body: fields,
    });
    expect(blind.status).toBe(428);
    expect((await convert(admin.token, event, { ...fields, type: 'wedding' })).status).toBe(400);

    // Duas pessoas ao mesmo tempo: uma consegue.
    const both = await Promise.all([
      convert(admin.token, event, fields),
      convert(admin.token, event, fields),
    ]);
    expect(both.map(({ status }) => status).sort()).toEqual([200, 412]);
  });
});
