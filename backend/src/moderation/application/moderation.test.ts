import type {
  CatalogEntry,
  CatalogSong,
  RightsGrant,
  SongLinks,
  SongReport,
  SongTags,
  SongVersion,
  User,
} from '@missa/domain';
import { beforeEach, describe, expect, it } from 'vitest';
import { FixedClock, RecordingTransactions, refusalOf } from '../../kernel/application/fakes';
import { Moderation } from './moderation';
import type {
  AccountNames,
  AuditLog,
  AuditRecord,
  CatalogForReview,
  RightsRecord,
  RightsRecords,
} from './ports';

const moderator: User = {
  id: 'mod-1',
  displayName: 'Moderação',
  email: 'm@x.test',
  isModerator: true,
  isAdmin: false,
};

const song: CatalogSong = {
  id: 'song-1',
  title: 'Canto de entrada (fictício)',
  artist: 'Autoria fictícia',
  artists: [],
  status: 'pending',
  submittedBy: 'author-1',
  links: { youtube: null, spotify: null },
  tags: { moments: [], seasons: [], themes: [], celebrations: [] },
};

const proposed: SongVersion = {
  id: 'version-1',
  songId: song.id,
  revision: 1,
  chordPro: '[G]Texto fictício',
  originalKey: 'G',
  createdAt: '2026-12-01T10:00:00.000Z',
  status: 'pending',
};

const grant: RightsGrant = {
  grantor: 'Autor da obra',
  evidence: 'Autorização por escrito, arquivo 12',
  attribution: 'Autoria fictícia',
  territory: ['BR'],
  expiresOn: null,
  uses: { display: true, transposition: true, offline: true, pdfExport: false },
};

class InMemoryCatalog implements CatalogForReview {
  readonly reviewed: CatalogEntry[] = [];
  readonly linked: SongLinks[] = [];
  readonly tagged: SongTags[] = [];

  constructor(private readonly entries: Map<string, CatalogEntry>) {}

  pendingVersions(): Promise<SongVersion[]> {
    return Promise.resolve([]);
  }

  songs(): Promise<Map<string, CatalogSong>> {
    return Promise.resolve(new Map());
  }

  openReports(): Promise<SongReport[]> {
    return Promise.resolve([]);
  }

  closeReports(): Promise<void> {
    return Promise.resolve();
  }

  songIdOfVersion(versionId: string): Promise<string | null> {
    const entry = [...this.entries.values()].find(({ versions }) =>
      versions.some((version) => version.id === versionId),
    );
    return Promise.resolve(entry?.song.id ?? null);
  }

  entry(songId: string): Promise<CatalogEntry | null> {
    return Promise.resolve(this.entries.get(songId) ?? null);
  }

  lockEntry(songId: string): Promise<CatalogEntry | null> {
    return this.entry(songId);
  }

  saveReview(entry: CatalogEntry): Promise<void> {
    this.entries.set(entry.song.id, entry);
    this.reviewed.push(entry);
    return Promise.resolve();
  }

  saveSongStatus(): Promise<void> {
    return Promise.resolve();
  }

  saveSongLinks(_songId: string, links: SongLinks): Promise<void> {
    this.linked.push(links);
    return Promise.resolve();
  }

  saveSongTags(_songId: string, tags: SongTags): Promise<void> {
    this.tagged.push(tags);
    return Promise.resolve();
  }
}

class RecordingAudit implements AuditLog {
  readonly recorded: Omit<AuditRecord, 'id' | 'occurredAt'>[] = [];

  record(entry: Omit<AuditRecord, 'id' | 'occurredAt'>): Promise<void> {
    this.recorded.push(entry);
    return Promise.resolve();
  }

  recent(): Promise<AuditRecord[]> {
    return Promise.resolve([]);
  }
}

class RecordingRights implements RightsRecords {
  readonly inserted: RightsRecord[] = [];

  insert(record: RightsRecord): Promise<void> {
    this.inserted.push(record);
    return Promise.resolve();
  }

  find(): Promise<null> {
    return Promise.resolve(null);
  }
}

const accounts: AccountNames = { displayNames: () => Promise.resolve(new Map()) };

describe('Moderation review', () => {
  let catalog: InMemoryCatalog;
  let audit: RecordingAudit;
  let rights: RecordingRights;
  let clock: FixedClock;
  let transactions: RecordingTransactions;
  let useCase: Moderation;

  beforeEach(() => {
    catalog = new InMemoryCatalog(new Map([[song.id, { song, versions: [proposed] }]]));
    audit = new RecordingAudit();
    rights = new RecordingRights();
    clock = new FixedClock(new Date('2026-12-06T12:00:00.000Z'));
    transactions = new RecordingTransactions();
    useCase = new Moderation({
      catalog,
      accounts,
      audit,
      rights,
      transactions,
      clock,
      removedAccountName: 'Removed account',
      describeTags: () => 'tags',
    });
  });

  it('publishes a new song with its version, records who authorized it and audits', async () => {
    await useCase.review(moderator, proposed.id, { kind: 'approve', rights: grant });

    expect(catalog.reviewed).toEqual([
      {
        song: { ...song, status: 'published' },
        versions: [{ ...proposed, status: 'published' }],
      },
    ]);
    expect(rights.inserted).toEqual([
      { versionId: proposed.id, rights: grant, recordedBy: moderator.id },
    ]);
    expect(audit.recorded).toEqual([
      {
        actorId: moderator.id,
        action: 'version-approved',
        songId: song.id,
        versionId: proposed.id,
        note: grant.evidence,
      },
    ]);
  });

  describe('links proposed with a new version (BR19)', () => {
    const YOUTUBE = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    const published: CatalogSong = { ...song, status: 'published' };
    const first: SongVersion = { ...proposed, id: 'version-0', revision: 1, status: 'published' };
    const proposal: SongVersion = {
      ...proposed,
      id: 'version-2',
      revision: 2,
      proposedLinks: { youtube: YOUTUBE, spotify: null },
    };

    beforeEach(() => {
      catalog = new InMemoryCatalog(
        new Map([[song.id, { song: published, versions: [first, proposal] }]]),
      );
      useCase = new Moderation({
        catalog,
        accounts,
        audit,
        rights,
        transactions,
        clock,
        removedAccountName: 'Removed account',
        describeTags: () => 'tags',
      });
    });

    it('saves the proposed links and audits them when the version is approved', async () => {
      await useCase.review(moderator, proposal.id, { kind: 'approve', rights: grant });

      expect(catalog.linked).toEqual([{ youtube: YOUTUBE, spotify: null }]);
      expect(audit.recorded.map(({ action }) => action)).toEqual([
        'version-approved',
        'links-changed',
      ]);
      expect(audit.recorded[1]).toMatchObject({
        actorId: moderator.id,
        songId: song.id,
        versionId: proposal.id,
        note: expect.stringContaining(YOUTUBE),
      });
    });

    it('saves no link when the version is rejected', async () => {
      await useCase.review(moderator, proposal.id, { kind: 'reject', reason: 'Link errado' });

      expect(catalog.linked).toEqual([]);
      expect(audit.recorded.map(({ action }) => action)).toEqual(['version-rejected']);
    });

    it('saves no link when the proposed one is already the song link', async () => {
      catalog = new InMemoryCatalog(
        new Map([
          [
            song.id,
            {
              song: { ...published, links: { youtube: YOUTUBE, spotify: null } },
              versions: [first, proposal],
            },
          ],
        ]),
      );
      useCase = new Moderation({
        catalog,
        accounts,
        audit,
        rights,
        transactions,
        clock,
        removedAccountName: 'Removed account',
        describeTags: () => 'tags',
      });

      await useCase.review(moderator, proposal.id, { kind: 'approve', rights: grant });

      expect(catalog.linked).toEqual([]);
      expect(audit.recorded.map(({ action }) => action)).toEqual(['version-approved']);
    });
  });

  it('rejects with the reason, records no authorization and audits the reason', async () => {
    await useCase.review(moderator, proposed.id, { kind: 'reject', reason: 'Letra incompleta' });

    expect(rights.inserted).toEqual([]);
    expect(audit.recorded).toEqual([
      expect.objectContaining({ action: 'version-rejected', note: 'Letra incompleta' }),
    ]);
  });

  it('refuses a rejection without a reason and changes nothing', async () => {
    expect(
      await refusalOf(useCase.review(moderator, proposed.id, { kind: 'reject', reason: '  ' })),
    ).toEqual({ kind: 'invalid', code: 'missing-reason' });
    expect(catalog.reviewed).toEqual([]);
    expect(audit.recorded).toEqual([]);
  });

  it('refuses to decide a version that was already decided', async () => {
    await useCase.review(moderator, proposed.id, { kind: 'reject', reason: 'Letra incompleta' });

    expect(
      await refusalOf(useCase.review(moderator, proposed.id, { kind: 'approve', rights: grant })),
    ).toEqual({ kind: 'conflict', code: 'not-pending' });
  });

  it('judges the expiry of the authorization by the UTC date of the clock', async () => {
    // 23h30 em Brasília do dia 6 já é dia 7 em UTC.
    clock.instant = new Date('2026-12-07T02:30:00.000Z');
    const endedYesterday = { ...grant, expiresOn: '2026-12-06' };

    expect(
      await refusalOf(
        useCase.review(moderator, proposed.id, { kind: 'approve', rights: endedYesterday }),
      ),
    ).toEqual({ kind: 'invalid', code: 'expired' });
  });

  it('names an account that no longer exists with the text it was given', async () => {
    const found = await useCase.describeCase(moderator, song.id);

    expect(found.authorName).toBe('Removed account');
  });

  it('lets whoever sent the song approve it, with the authorization recorded', async () => {
    const sender = { ...moderator, id: 'author-1' };

    expect(
      await refusalOf(
        useCase.review(sender, proposed.id, {
          kind: 'approve',
          rights: { ...grant, grantor: '' },
        }),
      ),
    ).toEqual({ kind: 'invalid', code: 'missing-grantor' });
    expect(catalog.reviewed).toEqual([]);

    await useCase.review(sender, proposed.id, { kind: 'approve', rights: grant });

    expect(catalog.reviewed).toHaveLength(1);
  });

  it('tells whether the case was sent by the moderator looking at it', async () => {
    const sender = { ...moderator, id: 'author-1' };

    expect((await useCase.describeCase(sender, song.id)).ownSubmission).toBe(true);
    expect((await useCase.describeCase(moderator, song.id)).ownSubmission).toBe(false);
  });

  it('answers not found for a version it does not know', async () => {
    expect(
      await refusalOf(useCase.review(moderator, 'unknown', { kind: 'approve', rights: grant })),
    ).toEqual({
      kind: 'not-found',
      code: undefined,
    });
  });
});

describe('Moderation of song links', () => {
  const links = { youtube: 'https://youtu.be/abcDEF12_-3', spotify: null };
  const setup = (change: Partial<CatalogSong> = {}) => {
    const catalog = new InMemoryCatalog(
      new Map([[song.id, { song: { ...song, ...change }, versions: [] }]]),
    );
    const audit = new RecordingAudit();
    const transactions = new RecordingTransactions();
    const useCase = new Moderation({
      catalog,
      accounts,
      audit,
      rights: new RecordingRights(),
      transactions,
      clock: new FixedClock(new Date('2026-12-07T12:00:00Z')),
      removedAccountName: 'Removed account',
      describeTags: () => 'tags',
    });
    return { catalog, audit, useCase };
  };

  it('saves the new links and records them', async () => {
    const { catalog, audit, useCase } = setup();

    await useCase.setSongLinks(moderator, song.id, links);

    expect(catalog.linked).toEqual([links]);
    expect(audit.recorded).toEqual([
      expect.objectContaining({
        actorId: moderator.id,
        action: 'links-changed',
        songId: song.id,
        versionId: null,
      }),
    ]);
  });

  it('neither saves nor records links that stay the same', async () => {
    const { catalog, audit, useCase } = setup({ links });

    await useCase.setSongLinks(moderator, song.id, links);

    expect(catalog.linked).toEqual([]);
    expect(audit.recorded).toEqual([]);
  });

  it('refuses a wrong link and a song that was taken down', async () => {
    const wrong = setup().useCase.setSongLinks(moderator, song.id, { youtube: 'x', spotify: null });
    const removed = setup({ status: 'removed' }).useCase.setSongLinks(moderator, song.id, links);

    expect(await refusalOf(wrong)).toEqual({ kind: 'invalid', code: 'invalid-youtube-link' });
    expect(await refusalOf(removed)).toEqual({ kind: 'conflict', code: 'song-removed' });
  });

  describe('filling only what is missing (ADR-032)', () => {
    const spotify = 'https://open.spotify.com/track/1234567890123456789012';

    it('fills the empty field, keeps the other one and records who asked', async () => {
      const { catalog, audit, useCase } = setup({
        links: { youtube: links.youtube, spotify: null },
      });

      const filled = await useCase.fillMissingSongLinks('admin-1', song.id, 'spotify', spotify);

      expect(filled).toBe(true);
      expect(catalog.linked).toEqual([{ youtube: links.youtube, spotify }]);
      expect(audit.recorded).toEqual([
        expect.objectContaining({
          actorId: 'admin-1',
          action: 'links-changed',
          songId: song.id,
          versionId: null,
        }),
      ]);
    });

    it('never overwrites a link someone already set', async () => {
      const { catalog, audit, useCase } = setup({ links });

      const filled = await useCase.fillMissingSongLinks(
        'admin-1',
        song.id,
        'youtube',
        'https://youtu.be/zzzzzzzzzzz',
      );

      expect(filled).toBe(false);
      expect(catalog.linked).toEqual([]);
      expect(audit.recorded).toEqual([]);
    });

    it('does nothing for a song that was taken down and refuses an unknown one', async () => {
      const removed = setup({ status: 'removed' });
      const url = 'https://youtu.be/abcDEF12_-3';

      expect(await removed.useCase.fillMissingSongLinks('admin-1', song.id, 'youtube', url)).toBe(
        false,
      );
      expect(removed.catalog.linked).toEqual([]);
      expect(
        await refusalOf(setup().useCase.fillMissingSongLinks('admin-1', 'unknown', 'youtube', url)),
      ).toEqual({ kind: 'not-found', code: undefined });
    });

    it('refuses an address that is not of that service', async () => {
      const wrong = setup().useCase.fillMissingSongLinks('admin-1', song.id, 'youtube', spotify);

      expect(await refusalOf(wrong)).toEqual({ kind: 'invalid', code: 'invalid-youtube-link' });
    });
  });
});

describe('Moderation of moments and seasons', () => {
  const setup = (change: Partial<CatalogSong> = {}) => {
    const catalog = new InMemoryCatalog(
      new Map([[song.id, { song: { ...song, ...change }, versions: [] }]]),
    );
    const audit = new RecordingAudit();
    const useCase = new Moderation({
      catalog,
      accounts,
      audit,
      rights: new RecordingRights(),
      transactions: new RecordingTransactions(),
      clock: new FixedClock(new Date('2026-12-08T12:00:00Z')),
      removedAccountName: 'Removed account',
      describeTags: ({ moments, seasons, themes }) =>
        `${moments.join()}|${seasons.join()}|${themes.join()}`,
    });
    return { catalog, audit, useCase };
  };
  const tags = {
    moments: ['communion'],
    seasons: ['lent'],
    themes: ['mass', 'adoration'],
  } as const;

  it('saves them and records what the song is now marked for', async () => {
    const { catalog, audit, useCase } = setup();

    await useCase.setSongTags(moderator, song.id, tags);

    expect(catalog.tagged).toEqual([expect.objectContaining(tags)]);
    expect(audit.recorded).toEqual([
      {
        actorId: moderator.id,
        action: 'tags-changed',
        songId: song.id,
        versionId: null,
        note: 'communion|lent|mass,adoration',
      },
    ]);
  });

  it('neither saves nor records what stays the same', async () => {
    const { catalog, audit, useCase } = setup({ tags: { ...tags, celebrations: [] } });

    await useCase.setSongTags(moderator, song.id, tags);

    expect(catalog.tagged).toEqual([]);
    expect(audit.recorded).toEqual([]);
  });

  it('refuses a song that was taken down', async () => {
    const removed = setup({ status: 'removed' }).useCase.setSongTags(moderator, song.id, tags);

    expect(await refusalOf(removed)).toEqual({ kind: 'conflict', code: 'song-removed' });
  });
});
