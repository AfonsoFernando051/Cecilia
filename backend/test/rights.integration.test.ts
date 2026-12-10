/** Registro das autorizações de uso e o que o servidor faz com ele (ADR-014, DEM-004). */
import type { ModerationCase, OfflineManifestDto, SongDetail } from '@missa/api-client';
import type { CatalogSong } from '@missa/domain';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness';
import { errorMessage, ministryFixtures } from './ministry-fixtures';
import { approve, rights } from './rights-fixtures';
import { item, setlistFixtures } from './setlist-fixtures';

let api: Harness;
const { account, ministryWith } = ministryFixtures(() => api);
const { moderator, publishedSong, createEvent, save, publish } = setlistFixtures(() => api);

beforeAll(async () => {
  api = await startHarness();
}, 30_000);

afterAll(async () => {
  await api?.stop();
});

const decide = (token: string, versionId: string, body: Record<string, unknown>) =>
  api.request(`/moderation/submissions/${versionId}/decision`, token, { body });

async function pendingSong() {
  const judge = await moderator();
  const author = await account();
  const response = await api.request('/songs/submissions', author.token, {
    body: {
      title: `Canção ${randomUUID()}`,
      artists: ['Autor fictício'],
      chordPro: '[G]Letra fictícia',
      originalKey: 'G',
      moments: ['entrance'],
      themes: ['mass'],
    },
  });
  const song = (await response.json()) as CatalogSong;
  const detail = (await (
    await api.request(`/songs/${song.id}`, author.token)
  ).json()) as SongDetail;
  return { judge, author, song, versionId: detail.latest.id };
}

const recorded = async (versionId: string) =>
  (
    await api.database.query(
      `SELECT grantor, evidence_ref, attribution, territory,
              to_char(expires_on, 'YYYY-MM-DD') AS expires_on, offline_allowed,
              transposition_allowed, pdf_export_allowed
       FROM rights_records WHERE version_id = $1`,
      [versionId],
    )
  ).rows;

describe('recording the authorization on approval', () => {
  it('keeps who authorized, the evidence, the attribution, the territory, the term and the uses', async () => {
    const { judge, versionId } = await pendingSong();
    const grant = approve({
      grantor: 'Herdeira da autora',
      evidence: 'Carta de 12/11/2026, arquivo 7',
      attribution: 'Letra de Autora fictícia, com autorização.',
      territory: ['BR', 'PT'],
      expiresOn: '2099-12-31',
      uses: { display: true, transposition: false, offline: true, pdfExport: true },
    });

    expect((await decide(judge.token, versionId, grant)).status).toBe(204);

    expect(await recorded(versionId)).toEqual([
      {
        grantor: 'Herdeira da autora',
        evidence_ref: 'Carta de 12/11/2026, arquivo 7',
        attribution: 'Letra de Autora fictícia, com autorização.',
        territory: ['BR', 'PT'],
        expires_on: '2099-12-31',
        offline_allowed: true,
        transposition_allowed: false,
        pdf_export_allowed: true,
      },
    ]);
  });

  it('records a grant with no term and for the whole world', async () => {
    const { judge, versionId } = await pendingSong();

    expect(
      (await decide(judge.token, versionId, approve({ territory: ['world'], expiresOn: null })))
        .status,
    ).toBe(204);

    expect(await recorded(versionId)).toMatchObject([{ territory: ['world'], expires_on: null }]);
  });

  it.each([
    ['a territory in lower case', { territory: ['br'] }, 'invalid-territory'],
    ['worldwide together with a country', { territory: ['world', 'BR'] }, 'invalid-territory'],
    ['a date that does not exist', { expiresOn: '2027-02-30' }, 'invalid-expiry'],
    ['a term that already ended', { expiresOn: '2020-01-01' }, 'expired'],
    [
      'no confirmation of the display',
      { uses: { ...rights().uses, display: false } },
      'missing-coverage',
    ],
  ])('refuses %s, and the song stays in moderation', async (_, change, code) => {
    const { judge, song, versionId, author } = await pendingSong();

    const response = await decide(judge.token, versionId, approve(change));

    expect(response.status).toBe(400);
    expect(await errorMessage(response)).toBe(code);
    expect(await recorded(versionId)).toEqual([]);
    const mine = (await (
      await api.request(`/songs/${song.id}`, author.token)
    ).json()) as SongDetail;
    expect(mine.song.status).toBe('pending');
  });

  it('refuses a body that leaves a field out or adds another', async () => {
    const { judge, versionId } = await pendingSong();
    const withoutGrantor = Object.fromEntries(
      Object.entries(rights()).filter(([field]) => field !== 'grantor'),
    );

    for (const body of [
      { kind: 'approve', rights: withoutGrantor },
      { kind: 'approve', rights: { ...rights(), extra: 'sobra' } },
      { kind: 'approve', evidence: 'Autorização', coversUse: true },
    ]) {
      expect((await decide(judge.token, versionId, body)).status).toBe(400);
    }
  });
});

describe('who sees the record', () => {
  it('shows the attribution to readers, and keeps the evidence and the grantor from them', async () => {
    const { judge, song, versionId } = await pendingSong();
    await decide(
      judge.token,
      versionId,
      approve({ grantor: 'Pessoa Titular Sigilosa', evidence: 'Arquivo secreto 99' }),
    );
    const reader = await account();

    const response = await api.request(`/songs/${song.id}`, reader.token);
    const body = await response.text();

    expect(JSON.parse(body)).toMatchObject({
      latest: { attribution: rights().attribution },
    });
    expect(body).not.toMatch(/Sigilosa|secreto/);
  });

  it('gives the moderation the whole record of a published song, and nothing for a pending one', async () => {
    const { judge, song, versionId } = await pendingSong();
    const waiting = (await (
      await api.request(`/moderation/songs/${song.id}`, judge.token)
    ).json()) as ModerationCase;
    expect(waiting.rights).toBeNull();

    await decide(
      judge.token,
      versionId,
      approve({ territory: ['BR', 'PT'], expiresOn: '2099-12-31' }),
    );

    const found = (await (
      await api.request(`/moderation/songs/${song.id}`, judge.token)
    ).json()) as ModerationCase;
    expect(found.rights).toEqual({
      ...rights({ territory: ['BR', 'PT'], expiresOn: '2099-12-31' }),
    });
  });
});

const forDownload = (token: string, eventId: string, purpose?: string) =>
  api.request(`/events/${eventId}/offline-manifest${purpose ? `?purpose=${purpose}` : ''}`, token);

async function manifestOf(token: string, eventId: string, purpose?: string) {
  const response = await forDownload(token, eventId, purpose);
  expect(response.status).toBe(200);
  return ((await response.json()) as { manifest: OfflineManifestDto }).manifest;
}

describe('the offline copy', () => {
  async function eventWith(grants: ReadonlyArray<Parameters<typeof approve>[0]>) {
    const context = await ministryWith('Músicos');
    const event = await createEvent(context.admin.token, context.ministry.id);
    const songs = [];
    for (const grant of grants) songs.push(await publishedSong(undefined, grant));
    const items = songs.map((song, index) => item(song, `k${index}`));
    expect((await save(context.admin.token, event.id, 1, items)).status).toBe(200);
    expect((await publish(context.admin.token, event.id)).status).toBe(200);
    return { ...context, event, songs };
  }

  it('leaves out of the download the versions without the offline grant, but not out of the reading', async () => {
    const { guest, event, songs } = await eventWith([
      { uses: { ...rights().uses, offline: true } },
      { uses: { ...rights().uses, offline: false } },
    ]);

    const reading = await manifestOf(guest.token, event.id);
    const download = await manifestOf(guest.token, event.id, 'download');

    expect(reading.items.map((entry) => entry.songVersionId)).toEqual(
      songs.map((song) => song.versionId),
    );
    expect(download.items.map((entry) => entry.songVersionId)).toEqual([songs[0]?.versionId]);
  });

  it('leaves out of the download a version whose term ended', async () => {
    const { guest, event, songs } = await eventWith([{}, {}]);
    await api.database.query(
      'UPDATE rights_records SET expires_on = current_date - 1 WHERE version_id = $1',
      [songs[1]?.versionId],
    );

    const download = await manifestOf(guest.token, event.id, 'download');

    expect(download.items.map((entry) => entry.songVersionId)).toEqual([songs[0]?.versionId]);
  });

  it('keeps delivering, to be read, a version whose term ended', async () => {
    const { guest, event, songs } = await eventWith([{}]);
    await api.database.query(
      'UPDATE rights_records SET expires_on = current_date - 1 WHERE version_id = $1',
      [songs[0]?.versionId],
    );

    expect((await manifestOf(guest.token, event.id)).items).toHaveLength(1);
  });

  describe('validity (DEM-006)', () => {
    const DAY_MS = 24 * 60 * 60 * 1000;
    const dayIn = (days: number) => new Date(Date.now() + days * DAY_MS).toISOString().slice(0, 10);

    async function validUntilOf(
      grants: ReadonlyArray<Parameters<typeof approve>[0]>,
      purpose = 'download',
    ) {
      const { guest, event } = await eventWith(grants);
      const before = Date.now();
      const { validUntil } = await manifestOf(guest.token, event.id, purpose);
      return { validUntil: new Date(validUntil), before, after: Date.now() };
    }

    it('lasts 7 days from the download when no grant has a term', async () => {
      const { validUntil, before, after } = await validUntilOf([{}, {}]);

      expect(validUntil.getTime()).toBeGreaterThanOrEqual(before + 7 * DAY_MS);
      expect(validUntil.getTime()).toBeLessThanOrEqual(after + 7 * DAY_MS);
    });

    it('is limited by the earliest term among the songs copied, through the end of its day', async () => {
      const { validUntil } = await validUntilOf([
        { expiresOn: dayIn(30) },
        { expiresOn: dayIn(3) },
        {},
      ]);

      expect(validUntil.toISOString()).toBe(`${dayIn(3)}T23:59:59.999Z`);
    });

    it('does not count the term of a song that was left out of the download', async () => {
      const { validUntil, before } = await validUntilOf([
        {},
        { expiresOn: dayIn(2), uses: { ...rights().uses, offline: false } },
      ]);

      expect(validUntil.getTime()).toBeGreaterThanOrEqual(before + 7 * DAY_MS);
    });

    it('is also informed when the package is only read', async () => {
      const { validUntil, before } = await validUntilOf([{}], 'read');

      expect(validUntil.getTime()).toBeGreaterThanOrEqual(before + 7 * DAY_MS);
    });
  });

  it('refuses a purpose that does not exist', async () => {
    const { guest, event } = await eventWith([{}]);

    expect((await forDownload(guest.token, event.id, 'copy')).status).toBe(400);
  });
});

describe('transposition in a setlist', () => {
  async function plan(grant: Parameters<typeof approve>[0]) {
    const context = await ministryWith('Músicos');
    const event = await createEvent(context.admin.token, context.ministry.id);
    const song = await publishedSong(undefined, grant);
    return { ...context, event, song };
  }
  const without = { uses: { ...rights().uses, transposition: false } };

  it('keeps a draft from using another key when the transposition was not granted', async () => {
    const { admin, event, song } = await plan(without);

    const response = await save(admin.token, event.id, 1, [item(song, 'k1', 'A')]);

    expect(response.status).toBe(400);
    expect(await errorMessage(response)).toBe('transposition-not-allowed');
  });

  it('accepts the original key, and any key when the transposition was granted', async () => {
    const { admin, event, song } = await plan(without);
    expect((await save(admin.token, event.id, 1, [item(song, 'k1', 'G')])).status).toBe(200);

    const granted = await plan({});
    expect(
      (await save(granted.admin.token, granted.event.id, 1, [item(granted.song, 'k1', 'A')]))
        .status,
    ).toBe(200);
  });

  it('keeps an item that already used its key after the grant was revoked, but not a new one', async () => {
    const { admin, event, song } = await plan({});
    expect((await save(admin.token, event.id, 1, [item(song, 'k1', 'A')])).status).toBe(200);
    await api.database.query(
      'UPDATE rights_records SET transposition_allowed = false WHERE version_id = $1',
      [song.versionId],
    );

    const kept = await save(admin.token, event.id, 2, [item(song, 'k1', 'A')]);
    const added = await save(admin.token, event.id, 3, [
      item(song, 'k1', 'A'),
      item(song, 'k2', 'B'),
    ]);

    expect(kept.status).toBe(200);
    expect(added.status).toBe(400);
    expect(await errorMessage(added)).toBe('transposition-not-allowed');
  });
});
