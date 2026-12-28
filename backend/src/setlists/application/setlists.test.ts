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
/** Convidado a tocar, sem ser do ministério (BR62). */
const GUEST = 'caio';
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
};

const published = (): SetlistVersionReference => ({ songId: 'song-1', publishable: true });

class InMemorySetlists implements SetlistRepository {
  draftVersion = 1;
  items: SetlistItem[] = [];
  readonly revisions: SetlistRevision[] = [];
  /** Os repertórios que o caso de uso pediu. */
  readonly asked = new Set<string>();
  private readonly keys = new Set<string>();

  lock(setlistId: string): Promise<number> {
    this.asked.add(setlistId);
    return Promise.resolve(this.draftVersion);
  }

  async readState(setlistId: string, canEdit: boolean) {
    return {
      ...(await this.readDraft(setlistId, canEdit)),
      published: await this.latestRevision(setlistId),
    };
  }

  readDraft(setlistId: string, canEdit: boolean): Promise<StoredDraft> {
    this.asked.add(setlistId);
    return Promise.resolve({
      draftVersion: this.draftVersion,
      draft: { items: canEdit ? this.items : [] },
    });
  }

  draftItems(setlistId: string): Promise<SetlistItem[]> {
    this.asked.add(setlistId);
    return Promise.resolve(this.items);
  }

  replaceDraft(setlistId: string, items: readonly SetlistItem[]): Promise<void> {
    this.asked.add(setlistId);
    this.items = [...items];
    this.draftVersion += 1;
    return Promise.resolve();
  }

  latestRevision(setlistId: string): Promise<SetlistRevision | null> {
    this.asked.add(setlistId);
    return Promise.resolve(this.revisions.at(-1) ?? null);
  }

  wasPublished(setlistId: string, idempotencyKey: string): Promise<boolean> {
    this.asked.add(setlistId);
    return Promise.resolve(this.keys.has(idempotencyKey));
  }

  insertRevision(setlistId: string, revision: SetlistRevision, key: string): Promise<void> {
    this.asked.add(setlistId);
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
  open: async (userId, eventId) => ({
    event: await events.get(userId, eventId),
    guest: userId === GUEST,
  }),
};

const capabilitiesOf = (userId: string): Capability[] =>
  userId === COORDINATOR ? ['manage_setlists', 'publish_setlists'] : [];

const access: MinistryAuthorization = {
  capabilitiesOf: (userId) =>
    userId === GUEST
      ? Promise.reject(new ApplicationError('forbidden'))
      : Promise.resolve(capabilitiesOf(userId)),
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
    catalog = new InMemoryCatalog(new Map([['version-1', published()]]));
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

  it('shows a guest only what was published, without asking about the ministry (BR62)', async () => {
    await save([entrance]);
    await useCase.publish(COORDINATOR, event.id, 'key');

    const state = await useCase.state(GUEST, event.id);

    expect(state).toMatchObject({ canEdit: false, canPublish: false, draft: { items: [] } });
    expect(state.published?.items).toEqual([entrance]);
    expect(await refusalOf(useCase.publish(GUEST, event.id, 'other'))).toMatchObject({
      kind: 'forbidden',
    });
  });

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
      catalog.references.set('version-1', { ...published(), publishable: false });

      expect(await refusalOf(save([entrance]))).toEqual({
        kind: 'invalid',
        code: 'unpublished-version',
      });
    });

    it('keeps an item already in the draft after its song is taken down', async () => {
      await save([entrance]);
      catalog.references.set('version-1', { ...published(), publishable: false });

      await expect(save([entrance])).resolves.toMatchObject({ draft: { items: [entrance] } });
    });

    it('lets any song be used in another key', async () => {
      await expect(save([{ ...entrance, eventKey: 'A' }])).resolves.toMatchObject({
        draft: { items: [{ eventKey: 'A' }] },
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

  describe('an event on several dates (BR39)', () => {
    it('reads, saves and publishes one setlist, the one of the first date', async () => {
      lookedUp = { ...event, seriesId: 'first-date' };

      await save([entrance]);
      await useCase.publish(COORDINATOR, event.id, 'key-1');
      const state = await useCase.state(COORDINATOR, event.id);
      const published = await useCase.published(MUSICIAN, event.id);

      expect([...setlists.asked]).toEqual(['first-date']);
      // Quem pediu continua vendo a data que abriu.
      expect(state.eventId).toBe(event.id);
      expect(published.event).toBe(lookedUp);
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
