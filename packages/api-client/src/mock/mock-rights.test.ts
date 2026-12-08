/** O mock repete o que o servidor faz com o registro das autorizações (ADR-014). */
import type { RightsGrant } from '@missa/domain';
import { beforeEach, describe, expect, it } from 'vitest';
import { createMockApiClient, type MockApiClient } from './create-mock-api-client';
import { MOCK_IDS } from './fixtures/ids';

const { songs, users, events } = MOCK_IDS;
const pendingVersionId = `${songs.pending}-v1`;
const grant = (change: Partial<RightsGrant> = {}): RightsGrant => ({
  grantor: 'Autor fictício, titular da obra',
  evidence: 'Arquivo 12',
  attribution: 'Letra e música de Autor fictício.',
  territory: ['BR', 'PT'],
  expiresOn: '2099-12-31',
  uses: { display: true, transposition: true, offline: true, pdfExport: false },
  ...change,
});

let mock: MockApiClient;
let api: MockApiClient['client'];
const signInAs = (userId: string) => mock.controls.signInAs(userId);

beforeEach(async () => {
  mock = createMockApiClient({ latencyMs: 0, now: () => new Date('2026-11-30T12:00:00.000Z') });
  api = mock.client;
  await signInAs(users.carla);
});

const approvePending = (change: Partial<RightsGrant> = {}) =>
  api.moderation.review(songs.pending, pendingVersionId, {
    kind: 'approve',
    rights: grant(change),
  });

describe('recording the authorization', () => {
  it('keeps it for the moderation, and the attribution for the readers', async () => {
    expect((await api.moderation.get(songs.pending)).rights).toBeNull();

    await approvePending();

    expect((await api.moderation.get(songs.pending)).rights).toEqual({
      ...grant(),
    });
    await signInAs(users.bruno);
    const detail = await api.songs.get(songs.pending);
    expect(detail.latest.attribution).toBe('Letra e música de Autor fictício.');
    expect(JSON.stringify(detail)).not.toMatch(/Arquivo 12|titular da obra/);
  });

  it('refuses what the server refuses: a territory out of the format and a term that ended', async () => {
    await expect(approvePending({ territory: ['br'] })).rejects.toMatchObject({
      kind: 'validation',
      message: 'invalid-territory',
    });
    await expect(approvePending({ expiresOn: '2026-11-29' })).rejects.toMatchObject({
      kind: 'validation',
      message: 'expired',
    });
  });

  it('has an authorization for the songs of the demonstration', async () => {
    expect((await api.moderation.get(songs.morningLight)).rights).toMatchObject({
      uses: { display: true, transposition: true, offline: true },
    });
  });
});

/** Aprova a música pendente e a põe no repertório rascunho do evento, no tom indicado. */
async function setlistWithPending(change: Partial<RightsGrant>, eventKey: string) {
  await approvePending(change);
  await signInAs(users.ana);
  const state = await api.setlists.get(events.nextSundayMass);
  const item = {
    itemKey: 'novo',
    songId: songs.pending,
    songVersionId: pendingVersionId,
    moment: 'entrance' as const,
    momentName: null,
    referenceUrl: null,
    eventKey,
  };
  return {
    state,
    item,
    save: () =>
      api.setlists.saveDraft(
        events.nextSundayMass,
        { items: [...state.draft.items, item] },
        state.draftVersion,
      ),
  };
}

describe('transposition in a setlist', () => {
  const without = { uses: { ...grant().uses, transposition: false } };

  it('keeps a draft from using another key when the transposition was not granted', async () => {
    const { save } = await setlistWithPending(without, 'A');

    await expect(save()).rejects.toMatchObject({
      kind: 'validation',
      message: 'transposition-not-allowed',
    });
  });

  it('accepts the original key, and any key when the transposition was granted', async () => {
    const original = await setlistWithPending(without, 'G');
    await expect(original.save()).resolves.toMatchObject({ canEdit: true });
  });

  it('accepts another key when the transposition was granted', async () => {
    const { save } = await setlistWithPending({}, 'A');

    await expect(save()).resolves.toMatchObject({ canEdit: true });
  });
});

describe('the offline copy', () => {
  async function publishedWith(change: Partial<RightsGrant>) {
    const { state, item, save } = await setlistWithPending(change, 'G');
    await save();
    await api.setlists.publish(events.nextSundayMass, 'chave-1');
    return { state, item };
  }

  it('leaves out of the download a version without the offline grant, but not out of the reading', async () => {
    const { item } = await publishedWith({ uses: { ...grant().uses, offline: false } });

    const reading = await api.offline.manifest(events.nextSundayMass);
    const download = await api.offline.manifest(events.nextSundayMass, 'download');

    expect(reading.manifest.items.map((entry) => entry.songVersionId)).toContain(
      item.songVersionId,
    );
    expect(download.manifest.items.map((entry) => entry.songVersionId)).not.toContain(
      item.songVersionId,
    );
    expect(download.manifest.items.length).toBe(reading.manifest.items.length - 1);
  });

  it('delivers it for download when it was granted', async () => {
    const { item } = await publishedWith({});

    const download = await api.offline.manifest(events.nextSundayMass, 'download');

    expect(download.manifest.items.map((entry) => entry.songVersionId)).toContain(
      item.songVersionId,
    );
  });

  describe('validity (DEM-006)', () => {
    const validUntilOf = async (change: Partial<RightsGrant>) => {
      await publishedWith(change);
      const { manifest } = await api.offline.manifest(events.nextSundayMass, 'download');
      return manifest.validUntil;
    };

    it('lasts 7 days from the download', async () => {
      expect(await validUntilOf({})).toBe('2026-12-07T12:00:00.000Z');
    });

    it('is limited by the earliest term of the songs copied', async () => {
      expect(await validUntilOf({ expiresOn: '2026-12-02' })).toBe('2026-12-02T23:59:59.999Z');
    });

    it('does not count the term of a song that was left out of the download', async () => {
      const change = { expiresOn: '2026-12-02', uses: { ...grant().uses, offline: false } };

      expect(await validUntilOf(change)).toBe('2026-12-07T12:00:00.000Z');
    });
  });
});
