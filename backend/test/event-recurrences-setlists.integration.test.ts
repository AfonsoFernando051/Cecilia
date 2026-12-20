/**
 * O repertório de cada ocorrência de uma repetição (BR42): ao contrário do evento em várias datas
 * (BR39), que tem um só, cada ocorrência publica, revisa, baixa, exporta, compartilha e avisa à
 * parte das outras.
 */
import type { OfflineManifestDto, SetlistState, SharedSetlistDto } from '@missa/api-client';
import { localDateOf, type MinistryEvent } from '@missa/domain';
import { generateKeyPairSync, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PostgresReminderCandidates } from '../src/notifications/infrastructure/postgres-reminder-candidates';
import { startHarness, type Harness } from './harness';
import { ministryFixtures } from './ministry-fixtures';
import { recurrenceFixtures, recurringMass } from './recurrence-fixtures';
import { item, setlistFixtures } from './setlist-fixtures';

const ZONE = 'America/Sao_Paulo';
const DAY_MS = 24 * 60 * 60 * 1000;

/** Uma chave RSA descartável: o canal do Android fica ligado, sem nada sair para o Google. */
const fcm = {
  projectId: 'cecilia-teste',
  clientEmail: 'push@cecilia-teste.iam.gserviceaccount.com',
  privateKey: generateKeyPairSync('rsa', {
    modulusLength: 2048,
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    publicKeyEncoding: { type: 'spki', format: 'pem' },
  }).privateKey,
};

let api: Harness;
const { account, ministryWith } = ministryFixtures(() => api);
const { publishedSong, save, publish } = setlistFixtures(() => api);
const { created, occurrencesOf } = recurrenceFixtures(() => api);

beforeAll(async () => {
  api = await startHarness({ push: { fcm } });
}, 30_000);

afterAll(async () => {
  await api?.stop();
});

/** Missa todo dia às 19h, a partir de depois de amanhã: a rotina de avisos usa o relógio do banco. */
async function dailyMasses() {
  const context = await ministryWith('Músicos');
  const { recurrence } = await created(
    context.admin.token,
    context.ministry.id,
    recurringMass({
      startsOn: localDateOf(new Date(Date.now() + 2 * DAY_MS).toISOString(), ZONE),
      pattern: { frequency: 'daily', interval: 1 },
      end: { kind: 'count', count: 4 },
    }),
  );
  const [first, second] = await occurrencesOf(
    context.admin.token,
    context.ministry.id,
    recurrence.id,
  );
  if (!first || !second) throw new Error('Faltaram ocorrências.');
  return { ...context, first, second };
}

const setlist = async (token: string, event: MinistryEvent) =>
  (await (await api.request(`/events/${event.id}/setlist`, token)).json()) as SetlistState;

const manifestOf = async (token: string, event: MinistryEvent) => {
  const response = await api.request(`/events/${event.id}/offline-manifest`, token);
  expect(response.status).toBe(200);
  return ((await response.json()) as { manifest: OfflineManifestDto }).manifest;
};

describe('the setlist of each occurrence (BR42)', () => {
  it('is published and revised without touching the others', async () => {
    const { admin, guest, first, second } = await dailyMasses();
    const [song, other] = [await publishedSong(), await publishedSong()];
    await save(admin.token, first.id, 1, [item(song, 'entrada')]);
    await save(admin.token, second.id, 1, [item(other, 'final')]);
    expect((await publish(admin.token, first.id)).status).toBe(200);

    expect((await setlist(guest.token, second)).published).toBeNull();

    expect((await publish(admin.token, second.id)).status).toBe(200);
    await save(admin.token, first.id, 2, [item(song, 'entrada', 'A')]);
    expect((await publish(admin.token, first.id)).status).toBe(200);

    expect((await setlist(guest.token, first)).published).toMatchObject({
      number: 2,
      items: [item(song, 'entrada', 'A')],
    });
    expect((await setlist(guest.token, second)).published).toMatchObject({
      number: 1,
      items: [item(other, 'final')],
    });
  });

  it('does not take the publication of another with the same idempotency key', async () => {
    const { admin, first, second } = await dailyMasses();
    const song = await publishedSong();
    for (const { id } of [first, second]) {
      await save(admin.token, id, 1, [item(song, 'entrada')]);
      expect((await publish(admin.token, id, 'mesma-chave')).status).toBe(200);
    }

    expect((await setlist(admin.token, first)).published?.number).toBe(1);
    expect((await setlist(admin.token, second)).published?.number).toBe(1);
  });

  it('has its own offline package, with the revision of that occurrence', async () => {
    const { admin, guest, first, second } = await dailyMasses();
    const song = await publishedSong();
    await save(admin.token, first.id, 1, [item(song, 'entrada')]);
    await publish(admin.token, first.id);
    const missing = await api.request(`/events/${second.id}/offline-manifest`, guest.token);
    expect(missing.status).toBe(404);

    await save(admin.token, second.id, 1, [item(song, 'final', 'D')]);
    await publish(admin.token, second.id);
    await publish(admin.token, second.id);

    const [one, two] = [
      await manifestOf(guest.token, first),
      await manifestOf(guest.token, second),
    ];
    expect(one).toMatchObject({ eventId: first.id, revision: 1 });
    expect(one.items.map(({ itemKey }) => itemKey)).toEqual(['entrada']);
    expect(two).toMatchObject({ eventId: second.id, revision: 2 });
    expect(two.items.map(({ itemKey }) => itemKey)).toEqual(['final']);
  });

  it.each(['pdf', 'pptx'])('is exported as %s only where it was published', async (file) => {
    const { admin, guest, first, second } = await dailyMasses();
    await save(admin.token, first.id, 1, [item(await publishedSong(), 'entrada')]);
    await publish(admin.token, first.id);
    const published = (event: MinistryEvent) =>
      api.request(`/events/${event.id}/setlist/${file}/published`, guest.token);

    const exported = await published(first);

    expect(exported.status).toBe(200);
    expect(exported.headers.get('content-disposition')).toContain(first.id);
    expect((await published(second)).status).toBe(404);
  });

  it('is shared by a link of that occurrence, with its own date', async () => {
    const { admin, first, second } = await dailyMasses();
    const song = await publishedSong();
    for (const [event, key] of [
      [first, 'entrada'],
      [second, 'final'],
    ] as const) {
      await save(admin.token, event.id, 1, [item(song, key)]);
      await publish(admin.token, event.id);
    }
    const share = (event: MinistryEvent) =>
      api.request(`/events/${event.id}/setlist/share`, admin.token, { method: 'POST' });
    const { code } = (await (await share(second)).json()) as { code: string };

    const open = async () => api.request(`/shared-setlists/${code}`, (await account()).token);
    const shared = (await (await open()).json()) as SharedSetlistDto;
    expect(shared.event.startsAt).toBe(second.startsAt);
    expect(shared.items.map(({ itemKey }) => itemKey)).toEqual(['final']);

    // Cancelar a outra ocorrência não derruba este link; cancelar esta, sim.
    await api.request(`/events/${first.id}/cancel`, admin.token, { method: 'POST' });
    expect((await open()).status).toBe(200);
    await api.request(`/events/${second.id}/cancel`, admin.token, { method: 'POST' });
    expect((await open()).status).toBe(404);
  });

  it('is what the reminder to publish looks at, one occurrence at a time (BR44)', async () => {
    const { admin, first, second } = await dailyMasses();
    const subscribed = await api.request('/push/subscriptions', admin.token, {
      body: { platform: 'android', token: `device-${randomUUID()}` },
    });
    expect(subscribed.status).toBe(204);
    await save(admin.token, first.id, 1, [item(await publishedSong(), 'entrada')]);
    await publish(admin.token, first.id);

    const { recipients } = await api.get(PostgresReminderCandidates).due(8 * DAY_MS);
    const published = (event: MinistryEvent) =>
      recipients
        .filter(({ eventId, userId }) => eventId === event.id && userId === admin.userId)
        .map(({ setlistPublished }) => setlistPublished);

    expect(published(first)).toEqual([true]);
    expect(published(second)).toEqual([false]);
  });
});
