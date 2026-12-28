/** Convite por link para tocar num evento, sem entrar no ministério (BR62, ADR-055). */
import type {
  EventGuests,
  EventInvitationPreview,
  GuestEvent,
  SetlistState,
} from '@missa/api-client';
import type { Ministry, MinistryEvent } from '@missa/domain';
import { createHash } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { EventGuests as GuestsUseCase } from '../src/events';
import { startHarness, type Harness } from './harness';
import { errorMessage, ministryFixtures } from './ministry-fixtures';
import { item, setlistFixtures } from './setlist-fixtures';

let api: Harness;
const { account, createMinistry, ministryWith } = ministryFixtures(() => api);
const { publishedSong, createEvent, save, publish } = setlistFixtures(() => api);

beforeAll(async () => {
  api = await startHarness();
}, 30_000);

afterAll(async () => {
  await api?.stop();
});

const linksPath = (eventId: string) => `/events/${eventId}/guest-links`;
const guestsPath = (eventId: string) => `/events/${eventId}/guests`;
const invite = (token: string, eventId: string) =>
  api.request(linksPath(eventId), token, { method: 'POST' });
const open = (code: string, token?: string) => api.request(`/event-invitations/${code}`, token);
const accept = (token: string | undefined, code: string) =>
  api.request(`/event-invitations/${code}/accept`, token, { method: 'POST' });
const read = (token: string, path: string) => api.request(path, token);
const mine = async (token: string) =>
  (await (await read(token, '/me/guest-events')).json()) as GuestEvent[];

async function codeOf(token: string, eventId: string): Promise<string> {
  const response = await invite(token, eventId);
  expect(response.status).toBe(201);
  expect(response.headers.get('cache-control')).toBe('no-store');
  return ((await response.json()) as { code: string }).code;
}

/** Evento com repertório publicado, e uma pessoa de fora do ministério que aceitou o convite. */
async function eventWithGuest() {
  const context = await ministryWith('Músicos');
  const { admin, ministry } = context;
  const event = await createEvent(admin.token, ministry.id);
  const song = await publishedSong();
  await save(admin.token, event.id, 1, [item(song, 'a', 'D')]);
  await publish(admin.token, event.id);
  const code = await codeOf(admin.token, event.id);
  const outsider = await account();
  expect((await accept(outsider.token, code)).status).toBe(200);
  return { ...context, event, song, code, outsider };
}

describe('inviting someone to play in an event (BR62, ADR-055)', () => {
  it('shows what the invitation is for, with or without an account, before any answer', async () => {
    const { admin, ministry } = await ministryWith('Músicos');
    const event = await createEvent(admin.token, ministry.id);
    const code = await codeOf(admin.token, event.id);

    const response = await open(code);

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    const preview = (await response.json()) as EventInvitationPreview;
    expect(preview).toEqual({
      host: { name: ministry.name, personal: false },
      event: {
        title: event.title,
        type: event.type,
        startsAt: event.startsAt,
        endDate: null,
        endTime: null,
        timezone: event.timezone,
        location: event.location,
      },
    });
    // Abrir o convite não dá acesso: só aceitar.
    const curious = await account();
    await open(code, curious.token);
    expect((await read(curious.token, `/events/${event.id}`)).status).toBe(403);
    expect((await accept(undefined, code)).status).toBe(401);
    const { rows } = await api.database.query<{ code_hash: string }>(
      'SELECT code_hash FROM event_guest_links WHERE event_id = $1',
      [event.id],
    );
    expect(rows).toEqual([{ code_hash: createHash('sha256').update(code).digest('hex') }]);
  });

  it('lets who accepted read the event and play the published setlist, and nothing else', async () => {
    const { admin, ministry, event, song, outsider } = await eventWithGuest();
    await save(admin.token, event.id, 2, [item(song, 'a', 'D'), item(song, 'rascunho', 'E')]);
    const { token } = outsider;

    const opened = await read(token, `/events/${event.id}`);
    expect(opened.status).toBe(200);
    const state = (await (await read(token, `/events/${event.id}/setlist`)).json()) as SetlistState;
    expect(state).toMatchObject({ canEdit: false, canPublish: false, draft: { items: [] } });
    expect(state.published?.items.map(({ itemKey }) => itemKey)).toEqual(['a']);
    expect((await read(token, `/events/${event.id}/offline-manifest`)).status).toBe(200);

    const refused = await Promise.all([
      read(token, `/ministries/${ministry.id}`),
      read(token, `/ministries/${ministry.id}/events`),
      read(token, `/events/${event.id}/roster`),
      read(token, `/events/${event.id}/setlist/share`),
      read(token, guestsPath(event.id)),
      invite(token, event.id),
      save(token, event.id, 3, []),
      publish(token, event.id),
      api.request(`/events/${event.id}/cancel`, token, { method: 'POST' }),
      api.request(`/events/${event.id}/finish`, token, { method: 'POST' }),
      api.request(`/events/${event.id}`, token, {
        method: 'PATCH',
        headers: { 'if-match': '"1"' },
        body: {
          title: 'Outro',
          startsAt: event.startsAt,
          timezone: event.timezone,
          location: event.location,
        },
      }),
    ]);
    expect(refused.map(({ status }) => status)).toEqual(refused.map(() => 403));
    const other = await createEvent(admin.token, ministry.id);
    expect((await read(token, `/events/${other.id}`)).status).toBe(403);
    expect((await read(token, `/events/${other.id}/setlist`)).status).toBe(403);
  });

  it('exports the published setlist but not the draft', async () => {
    const { event, outsider } = await eventWithGuest();
    const file = (source: string) =>
      read(outsider.token, `/events/${event.id}/setlist/pdf/${source}`);

    expect((await file('published')).status).toBe(200);
    expect((await file('draft')).status).toBe(403);
  });

  it('lists the event for the guest with who invited, once, and not for members', async () => {
    const { ministry, event, code, outsider, guest } = await eventWithGuest();
    expect((await accept(outsider.token, code)).status).toBe(200);
    expect((await accept(guest.token, code)).status).toBe(200);

    expect(await mine(outsider.token)).toEqual([
      {
        event: expect.objectContaining({ id: event.id }),
        host: { name: ministry.name, personal: false },
      },
    ]);
    // Quem já é do ministério abre o evento por ele: não vira convidado.
    expect(await mine(guest.token)).toEqual([]);
  });

  it('opens every date of the event, because the setlist is one (BR39)', async () => {
    const { admin, ministry } = await ministryWith('Músicos');
    const first = await createEvent(admin.token, ministry.id);
    const second = (await (
      await api.request(`/events/${first.id}/dates`, admin.token, {
        body: { startsAt: '2027-01-17T13:00:00Z' },
      })
    ).json()) as MinistryEvent;
    const code = await codeOf(admin.token, second.id);
    const outsider = await account();

    const accepted = (await (await accept(outsider.token, code)).json()) as MinistryEvent;

    expect(accepted.id).toBe(second.id);
    expect((await read(outsider.token, `/events/${first.id}/setlist`)).status).toBe(200);
    expect((await mine(outsider.token)).map(({ event }) => event.id)).toEqual([
      first.id,
      second.id,
    ]);
  });

  it('is managed only by who manages events', async () => {
    const { admin, guest, event, outsider } = await eventWithGuest();
    expect((await invite(guest.token, event.id)).status).toBe(403);
    expect((await read(guest.token, guestsPath(event.id))).status).toBe(403);
    expect((await invite((await account()).token, event.id)).status).toBe(403);

    const listed = await read(admin.token, guestsPath(event.id));
    expect(listed.headers.get('cache-control')).toBe('no-store');
    expect((await listed.json()) as EventGuests).toEqual({
      activeLinks: 1,
      guests: [{ userId: outsider.userId, displayName: 'Pessoa teste' }],
    });
  });

  it('stops the links without taking out who already accepted', async () => {
    const { admin, event, code, outsider } = await eventWithGuest();

    const stopped = await api.request(linksPath(event.id), admin.token, { method: 'DELETE' });

    expect(stopped.status).toBe(204);
    const late = await accept((await account()).token, code);
    expect(late.status).toBe(404);
    expect(await errorMessage(late)).toBe('event-invitation-not-found');
    expect((await open(code)).status).toBe(404);
    expect((await read(outsider.token, `/events/${event.id}`)).status).toBe(200);
  });

  it('closes the event to who is taken out, who only returns with a newer link', async () => {
    const { admin, event, code, outsider } = await eventWithGuest();
    const place = `${guestsPath(event.id)}/${outsider.userId}`;

    expect((await api.request(place, admin.token, { method: 'DELETE' })).status).toBe(204);
    expect((await read(outsider.token, `/events/${event.id}`)).status).toBe(403);
    expect((await read(outsider.token, `/events/${event.id}/setlist`)).status).toBe(403);
    expect(await mine(outsider.token)).toEqual([]);
    const again = await accept(outsider.token, code);
    expect(again.status).toBe(409);
    expect(await errorMessage(again)).toBe('guest-removed');

    const newer = await codeOf(admin.token, event.id);
    expect((await accept(outsider.token, newer)).status).toBe(200);
    expect((await read(outsider.token, `/events/${event.id}`)).status).toBe(200);
  });

  it('lets the guest leave and come back with the same link, but not take others out', async () => {
    const { event, code, outsider } = await eventWithGuest();
    const other = await account();
    await accept(other.token, code);
    const leave = (token: string, userId: string) =>
      api.request(`${guestsPath(event.id)}/${userId}`, token, { method: 'DELETE' });

    expect((await leave(outsider.token, other.userId)).status).toBe(403);
    expect((await leave(outsider.token, outsider.userId)).status).toBe(204);
    expect((await read(outsider.token, `/events/${event.id}`)).status).toBe(403);
    expect((await accept(outsider.token, code)).status).toBe(200);
  });

  it('refuses an event that is over or cancelled', async () => {
    const { admin, event, code, outsider } = await eventWithGuest();
    await api.database.query(
      `UPDATE events SET starts_at = now() - interval '2 hours', finished_at = now() WHERE id = $1`,
      [event.id],
    );
    const late = await invite(admin.token, event.id);
    expect(late.status).toBe(409);
    expect(await errorMessage(late)).toBe('event-over');
    expect(await errorMessage(await accept((await account()).token, code))).toBe('event-over');
    expect((await open(code)).status).toBe(409);
    // Quem já tocou continua vendo o repertório do dia.
    expect((await read(outsider.token, `/events/${event.id}/setlist`)).status).toBe(200);

    const { admin: other, ministry } = await ministryWith('Músicos');
    const cancelled = await createEvent(other.token, ministry.id);
    const cancelledCode = await codeOf(other.token, cancelled.id);
    await api.request(`/events/${cancelled.id}/cancel`, other.token, { method: 'POST' });
    expect(await errorMessage(await invite(other.token, cancelled.id))).toBe('event-cancelled');
    expect(await errorMessage(await open(cancelledCode))).toBe('event-cancelled');
  });

  it('ends when the event moves to another ministry', async () => {
    const { admin, event, code, outsider } = await eventWithGuest();
    const destination: Ministry = await createMinistry(admin.token);
    const moved = await api.request(`/events/${event.id}/transfer`, admin.token, {
      method: 'POST',
      body: { ministryId: destination.id },
      headers: { 'if-match': '"1"' },
    });
    expect(moved.status).toBe(200);

    expect((await read(outsider.token, `/events/${event.id}`)).status).toBe(403);
    expect((await open(code)).status).toBe(404);
    expect(await mine(outsider.token)).toEqual([]);
  });

  it('forgets a deleted account', async () => {
    const { event, outsider } = await eventWithGuest();

    await api.get(GuestsUseCase).eraseOf(outsider.userId);

    const { rows } = await api.database.query('SELECT 1 FROM event_guests WHERE series_id = $1', [
      event.id,
    ]);
    expect(rows).toEqual([]);
  });

  it('does not tell a made-up code from a stopped one', async () => {
    expect((await open('x'.repeat(32))).status).toBe(404);
    expect((await open('not a code')).status).toBe(404);
  });
});
