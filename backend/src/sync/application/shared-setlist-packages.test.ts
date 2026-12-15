import type { MinistryEvent, SetlistItem, SetlistRevision } from '@missa/domain';
import { describe, expect, it } from 'vitest';
import { ApplicationError } from '../../kernel/application/errors';
import { refusalOf } from '../../kernel/application/fakes';
import type { CatalogContents, ContentDigest, DeliverableContent, SharedSetlists } from './ports';
import { SharedSetlistPackages } from './shared-setlist-packages';

const event: MinistryEvent = {
  id: 'event-1',
  ministryId: 'ministry-1',
  type: 'retreat',
  title: 'Retiro de jovens',
  startsAt: '2026-12-11T22:00:00.000Z',
  endDate: '2026-12-13',
  endTime: '12:00',
  timezone: 'America/Sao_Paulo',
  location: 'Casa de retiro (fictícia)',
  status: 'scheduled',
  version: 4,
};

const item = (n: number): SetlistItem => ({
  itemKey: `item-${n}`,
  songId: `song-${n}`,
  songVersionId: `version-${n}`,
  moment: null,
  momentName: 'Acolhida',
  eventKey: 'D',
});

const revision: SetlistRevision = {
  id: 'revision-1',
  number: 2,
  items: [item(1), item(2)],
  publishedAt: '2026-12-10T12:00:00.000Z',
  publishedBy: 'ana',
};

const deliverable: DeliverableContent = {
  songTitle: 'Canto 1 (fictício)',
  originalKey: 'C',
  links: { youtube: null, spotify: null },
  chordPro: '[C]Texto fictício',
};

const shared: SharedSetlists = {
  open: (code) =>
    code === 'c0de'
      ? Promise.resolve({
          code,
          source: { name: 'Ministério Jovem', personal: false },
          event,
          revision,
        })
      : Promise.reject(new ApplicationError('not-found', 'share-not-found')),
};
// A segunda música foi retirada da Biblioteca (BR12).
const catalog: CatalogContents = {
  contents: () => Promise.resolve(new Map([['version-1', deliverable]])),
};
const digest: ContentDigest = { sha256Hex: (content) => `sha(${content})` };

describe('SharedSetlistPackages (BR40)', () => {
  const packages = new SharedSetlistPackages({ shared, catalog, digest });

  it('delivers the published revision with what plays it, without place or people', async () => {
    const result = await packages.of('c0de');

    expect(result).toEqual({
      code: 'c0de',
      source: { name: 'Ministério Jovem', personal: false },
      event: {
        title: 'Retiro de jovens',
        type: 'retreat',
        startsAt: '2026-12-11T22:00:00.000Z',
        endDate: '2026-12-13',
        timezone: 'America/Sao_Paulo',
      },
      revision: 2,
      publishedAt: '2026-12-10T12:00:00.000Z',
      items: [
        {
          itemKey: 'item-1',
          songId: 'song-1',
          songVersionId: 'version-1',
          hash: 'sha([C]Texto fictício)',
          songTitle: 'Canto 1 (fictício)',
          originalKey: 'C',
          eventKey: 'D',
          moment: null,
          momentName: 'Acolhida',
          links: { youtube: null, spotify: null },
        },
      ],
      payloads: { 'version-1': '[C]Texto fictício' },
    });
    expect(JSON.stringify(result)).not.toContain('Casa de retiro');
    expect(JSON.stringify(result)).not.toContain('ana');
  });

  it('passes on a link that does not open', async () => {
    expect(await refusalOf(packages.of('guess'))).toEqual({
      kind: 'not-found',
      code: 'share-not-found',
    });
  });
});
