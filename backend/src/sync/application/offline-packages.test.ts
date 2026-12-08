import type { MinistryEvent, SetlistItem, SetlistRevision } from '@missa/domain';
import { beforeEach, describe, expect, it } from 'vitest';
import { FixedClock, refusalOf } from '../../kernel/application/fakes';
import { OfflinePackages } from './offline-packages';
import type { OfflinePackage } from './offline-packages';
import type {
  CatalogContents,
  ContentDigest,
  DeliverableContent,
  PublishedSetlists,
} from './ports';

const NOW = new Date('2026-12-06T12:00:00.000Z');

const event: MinistryEvent = {
  id: 'event-1',
  ministryId: 'ministry-1',
  type: 'mass',
  title: 'Missa das 10h',
  startsAt: '2026-12-13T13:00:00.000Z',
  endDate: null,
  endTime: null,
  timezone: 'America/Sao_Paulo',
  location: 'Matriz',
  status: 'scheduled',
  version: 1,
};

const itemOf = (n: number): SetlistItem => ({
  itemKey: `item-${n}`,
  songId: `song-${n}`,
  songVersionId: `version-${n}`,
  moment: null,
  momentName: null,
  eventKey: 'G',
});

const revision: SetlistRevision = {
  id: 'revision-1',
  number: 3,
  items: [itemOf(1), itemOf(2)],
  publishedAt: NOW.toISOString(),
  publishedBy: 'ana',
};

const content = (n: number, offline: boolean, grantExpiresOn: string | null = null) =>
  [
    `version-${n}`,
    {
      links: { youtube: null, spotify: null },
      songTitle: `Canto ${n} (fictício)`,
      originalKey: 'G',
      chordPro: `[G]Texto fictício ${n}`,
      permissions: { transposition: true, offline, pdfExport: false },
      grantExpiresOn,
    },
  ] as const;

class FakeSetlists implements PublishedSetlists {
  current: SetlistRevision | null = revision;

  published() {
    return Promise.resolve({ event, revision: this.current });
  }
}

class FakeCatalog implements CatalogContents {
  deliverable = new Map<string, DeliverableContent>();

  contents(versionIds: readonly string[]): Promise<Map<string, DeliverableContent>> {
    return Promise.resolve(
      new Map([...this.deliverable].filter(([versionId]) => versionIds.includes(versionId))),
    );
  }
}

const digest: ContentDigest = { sha256Hex: (text) => `sha256(${text})` };

describe('OfflinePackages', () => {
  let setlists: FakeSetlists;
  let catalog: FakeCatalog;
  let useCase: OfflinePackages;

  beforeEach(() => {
    setlists = new FakeSetlists();
    catalog = new FakeCatalog();
    catalog.deliverable = new Map([content(1, true), content(2, false)]);
    useCase = new OfflinePackages({ setlists, catalog, digest, clock: new FixedClock(NOW) });
  });

  const versionsIn = ({ manifest }: OfflinePackage) =>
    manifest.items.map((item) => item.songVersionId);

  it('answers not found while nothing was published', async () => {
    setlists.current = null;

    expect(await refusalOf(useCase.of('ana', event.id))).toEqual({
      kind: 'not-found',
      code: 'not-published',
    });
  });

  it('delivers every deliverable song for reading', async () => {
    const reading = await useCase.of('ana', event.id, 'read');

    expect(versionsIn(reading)).toEqual(['version-1', 'version-2']);
    expect(Object.keys(reading.payloads)).toEqual(['version-1', 'version-2']);
  });

  it('keeps on the device only the songs whose offline copy was granted', async () => {
    const download = await useCase.of('ana', event.id, 'download');

    expect(versionsIn(download)).toEqual(['version-1']);
    expect(Object.keys(download.payloads)).toEqual(['version-1']);
  });

  it('leaves out songs that can no longer be delivered', async () => {
    catalog.deliverable.delete('version-2');

    expect(versionsIn(await useCase.of('ana', event.id))).toEqual(['version-1']);
  });

  it('gives each item the digest of its content and the revision it came from', async () => {
    const { manifest } = await useCase.of('ana', event.id);

    expect(manifest).toMatchObject({ eventTitle: event.title, revision: 3 });
    expect(manifest.items[0]).toMatchObject({ hash: 'sha256([G]Texto fictício 1)' });
  });

  it('is valid for seven days from now', async () => {
    const { manifest } = await useCase.of('ana', event.id, 'download');

    expect(manifest.validUntil).toBe('2026-12-13T12:00:00.000Z');
  });

  it('is valid only until the earliest offline grant among the copied songs ends', async () => {
    catalog.deliverable = new Map([
      content(1, true, '2026-12-08'),
      content(2, false, '2026-12-07'),
    ]);

    const { manifest } = await useCase.of('ana', event.id, 'read');

    // O prazo da música sem cópia offline não limita a validade.
    expect(manifest.validUntil).toBe('2026-12-08T23:59:59.999Z');
  });
});
