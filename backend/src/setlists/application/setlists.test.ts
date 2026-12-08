import type {
  Capability,
  MinistryEvent,
  SetlistItem,
  SetlistRevision,
  SetlistVersionReference,
} from '@missa/domain';
import { beforeEach, describe, expect, it } from 'vitest';
import { ApplicationError } from '../../kernel/application/errors';
import {
  FixedClock,
  RecordingTransactions,
  refusalOf,
  SequentialIds,
} from '../../kernel/application/fakes';
import type {
  CatalogVersions,
  EventLookup,
  MinistryAuthorization,
  SetlistRepository,
  StoredDraft,
} from './ports';
import { etagOf, Setlists } from './setlists';

const COORDINATOR = 'ana';
const MUSICIAN = 'bia';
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

const entrance: SetlistItem = {
  itemKey: 'item-1',
  songId: 'song-1',
  songVersionId: 'version-1',
  moment: 'entrance',
  momentName: null,
  eventKey: 'G',
  referenceUrl: null,
};

const published = (originalKey: string, transposition: boolean): SetlistVersionReference => ({
  songId: 'song-1',
  publishable: true,
  originalKey,
  permissions: { transposition },
});

class InMemorySetlists implements SetlistRepository {
  draftVersion = 1;
  items: SetlistItem[] = [];
  readonly revisions: SetlistRevision[] = [];
  private readonly keys = new Set<string>();

  lock(): Promise<number> {
    return Promise.resolve(this.draftVersion);
  }

  readDraft(_eventId: string, canEdit: boolean): Promise<StoredDraft> {
    return Promise.resolve({
      draftVersion: this.draftVersion,
      draft: { items: canEdit ? this.items : [] },
    });
  }

  draftItems(): Promise<SetlistItem[]> {
    return Promise.resolve(this.items);
  }

  replaceDraft(_eventId: string, items: readonly SetlistItem[]): Promise<void> {
    this.items = [...items];
    this.draftVersion += 1;
    return Promise.resolve();
  }

  latestRevision(): Promise<SetlistRevision | null> {
    return Promise.resolve(this.revisions.at(-1) ?? null);
  }

  wasPublished(_eventId: string, idempotencyKey: string): Promise<boolean> {
    return Promise.resolve(this.keys.has(idempotencyKey));
  }

  insertRevision(_eventId: string, revision: SetlistRevision, key: string): Promise<void> {
    this.revisions.push(revision);
    this.keys.add(key);
    return Promise.resolve();
  }
}

/** O evento que o repertório consulta; os testes de retiro trocam o tipo. */
let lookedUp = event;

const events: EventLookup = {
  get: (_userId, eventId) =>
    eventId === event.id
      ? Promise.resolve(lookedUp)
      : Promise.reject(new ApplicationError('not-found')),
};

const capabilitiesOf = (userId: string): Capability[] =>
  userId === COORDINATOR ? ['manage_setlists', 'publish_setlists'] : [];

const access: MinistryAuthorization = {
  capabilitiesOf: (userId) => Promise.resolve(capabilitiesOf(userId)),
  requireCapability: (userId, _ministryId, capability) =>
    capabilitiesOf(userId).includes(capability)
      ? Promise.resolve()
      : Promise.reject(new ApplicationError('forbidden')),
};

class InMemoryCatalog implements CatalogVersions {
  constructor(public readonly references: Map<string, SetlistVersionReference>) {}

  versions(versionIds: readonly string[]): Promise<Map<string, SetlistVersionReference>> {
    return Promise.resolve(
      new Map(
        versionIds.flatMap((id) => {
          const reference = this.references.get(id);
          return reference ? [[id, reference] as const] : [];
        }),
      ),
    );
  }
}

describe('Setlists', () => {
  let setlists: InMemorySetlists;
  let catalog: InMemoryCatalog;
  let useCase: Setlists;

  beforeEach(() => {
    lookedUp = event;
    setlists = new InMemorySetlists();
    catalog = new InMemoryCatalog(new Map([['version-1', published('G', false)]]));
    useCase = new Setlists({
      setlists,
      events,
      access,
      catalog,
      transactions: new RecordingTransactions(),
      clock: new FixedClock(NOW),
      ids: new SequentialIds('revision'),
    });
  });

  const save = (items: readonly SetlistItem[], ifMatch = etagOf(setlists.draftVersion)) =>
    useCase.saveDraft(COORDINATOR, event.id, ifMatch, items);

  describe('draft', () => {
    it('requires the version of the draft the person opened', async () => {
      expect(
        await refusalOf(useCase.saveDraft(COORDINATOR, event.id, undefined, [entrance])),
      ).toEqual({
        kind: 'precondition-required',
        code: 'precondition-required',
      });
    });

    it('refuses a change made from an outdated draft and keeps the current one', async () => {
      await save([entrance]);

      expect(await refusalOf(save([], etagOf(1)))).toEqual({
        kind: 'precondition-failed',
        code: 'stale-draft',
      });
      expect(setlists.items).toEqual([entrance]);
    });

    it('saves the items and answers with the new version', async () => {
      const state = await save([entrance]);

      expect(state).toMatchObject({
        draftVersion: 2,
        draft: { items: [entrance] },
        canEdit: true,
        canPublish: true,
      });
    });

    it('accepts only published content for a new item', async () => {
      catalog.references.set('version-1', { ...published('G', false), publishable: false });

      expect(await refusalOf(save([entrance]))).toEqual({
        kind: 'invalid',
        code: 'unpublished-version',
      });
    });

    it('keeps an item already in the draft after its song is taken down', async () => {
      await save([entrance]);
      catalog.references.set('version-1', { ...published('G', false), publishable: false });

      await expect(save([entrance])).resolves.toMatchObject({ draft: { items: [entrance] } });
    });

    it('needs the transposition granted to change the key', async () => {
      expect(await refusalOf(save([{ ...entrance, eventKey: 'A' }]))).toEqual({
        kind: 'invalid',
        code: 'transposition-not-allowed',
      });
    });

    it('lets only people who manage setlists change the draft', async () => {
      expect(await refusalOf(useCase.saveDraft(MUSICIAN, event.id, etagOf(1), [entrance]))).toEqual(
        { kind: 'forbidden', code: undefined },
      );
    });

    it('hides the draft from people who cannot edit it', async () => {
      await save([entrance]);

      expect(await useCase.state(MUSICIAN, event.id)).toMatchObject({
        draft: { items: [] },
        canEdit: false,
        canPublish: false,
      });
    });
  });

  describe('publish', () => {
    it('publishes the draft as a numbered revision, by whom and when', async () => {
      await save([entrance]);

      const state = await useCase.publish(COORDINATOR, event.id, 'key-1');

      expect(state.published).toEqual({
        id: 'revision-1',
        number: 1,
        items: [entrance],
        publishedAt: NOW.toISOString(),
        publishedBy: COORDINATOR,
      });
    });

    it('never publishes twice with the same idempotency key', async () => {
      await save([entrance]);

      await useCase.publish(COORDINATOR, event.id, 'key-1');
      await useCase.publish(COORDINATOR, event.id, 'key-1');

      expect(setlists.revisions).toHaveLength(1);
    });

    it('refuses to publish an empty setlist', async () => {
      expect(await refusalOf(useCase.publish(COORDINATOR, event.id, 'key-1'))).toEqual({
        kind: 'invalid',
        code: 'empty-setlist',
      });
    });
  });

  describe('reference links', () => {
    const linked: SetlistItem = { ...entrance, referenceUrl: 'https://youtu.be/abcDEF12_-3' };

    it('refuses a link that is not a video or a track and keeps the draft', async () => {
      const wrong = { ...entrance, referenceUrl: 'https://example.test/video' };

      expect(await refusalOf(save([wrong]))).toEqual({
        kind: 'invalid',
        code: 'invalid-reference',
      });
      expect(setlists.items).toEqual([]);
    });

    it('keeps the published link until the next publication', async () => {
      await save([linked]);
      await useCase.publish(COORDINATOR, event.id, 'key-1');

      await save([
        { ...linked, referenceUrl: 'https://open.spotify.com/track/0123456789abcdefABCDEF' },
      ]);

      const state = await useCase.state(MUSICIAN, event.id);
      expect(state.published?.items[0]?.referenceUrl).toBe('https://youtu.be/abcDEF12_-3');
    });
  });

  describe('free moments of a retreat', () => {
    const adoration: SetlistItem = { ...entrance, moment: null, momentName: 'Adoração' };

    it('saves several songs in the same moment', async () => {
      lookedUp = { ...event, type: 'retreat', endDate: '2026-12-15' };
      const items = [adoration, { ...adoration, itemKey: 'item-2' }];

      await expect(save(items)).resolves.toMatchObject({ draft: { items } });
    });

    it('refuses a free moment name in a mass and keeps the draft', async () => {
      expect(await refusalOf(save([adoration]))).toEqual({
        kind: 'invalid',
        code: 'moment-name-not-allowed',
      });
      expect(setlists.items).toEqual([]);
    });
  });
});
