/**
 * O adaptador de moderação dos apps contra a API de verdade, pelos dois transportes:
 * cookies com CSRF (web) e token (app).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { clientFixtures, peopleOf } from './client-fixtures';
import { startHarness, type Harness } from './harness';
import { approve } from './approval-fixtures';

let api: Harness;
const { browser, device } = clientFixtures(() => api);

beforeAll(async () => {
  api = await startHarness();
}, 30_000);

afterAll(async () => {
  await api?.stop();
});

const transports = [
  ['web (cookies)', () => browser().session],
  ['app (token)', () => device().openApp()],
] as const;

describe.each(transports)('moderation, %s', (_, newSession) => {
  const { somebody } = peopleOf(newSession);

  /** Quem modera: a conta é comum e o banco a promove, como o servidor faz. */
  async function moderator() {
    const judge = await somebody();
    await api.database.query('UPDATE users SET is_moderator = true WHERE id = $1', [judge.user.id]);
    return judge;
  }

  const sheet = (title: string) => ({
    title,
    artists: ['Autor fictício'],
    chordPro: `{title: ${title}}\n[G]Letra fictícia`,
    originalKey: 'G',
    moments: ['entrance' as const],
    themes: ['mass' as const],
  });

  const unique = () => `Cifra ${randomUUID().slice(0, 8)}`;

  it('shows a submission to the moderator and publishes it with the evidence', async () => {
    const author = await somebody();
    const judge = await moderator();
    const title = unique();
    const submitted = await author.client.songs.submit(sheet(title));

    const queue = await judge.client.moderation.queue();
    const waiting = queue.submissions.find((entry) => entry.song.id === submitted.id);
    expect(waiting).toMatchObject({ kind: 'new-song', authorName: author.user.displayName });
    const found = await judge.client.moderation.get(submitted.id);
    expect(found).toMatchObject({ authorName: author.user.displayName, published: null });
    await judge.client.moderation.review(submitted.id, found.pending?.id ?? '', approve());

    const reader = await somebody();
    const search = await reader.client.songs.search({ query: title, page: 1, pageSize: 5 });
    expect(search.items.map((song) => song.id)).toEqual([submitted.id]);
    const history = (await judge.client.moderation.queue()).history;
    expect(history[0]).toMatchObject({ action: 'version-approved', songId: submitted.id });
  });

  it('rejects with a reason that the author can read', async () => {
    const author = await somebody();
    const judge = await moderator();
    const submitted = await author.client.songs.submit(sheet(unique()));
    const found = await judge.client.moderation.get(submitted.id);

    await judge.client.moderation.review(submitted.id, found.pending?.id ?? '', {
      kind: 'reject',
      reason: 'Sem autorização do autor',
    });

    const mine = await author.client.songs.get(submitted.id);
    expect(mine.rejected).toMatchObject({ rejectionReason: 'Sem autorização do autor' });
  });

  it('archives reports and takes a song down', async () => {
    const author = await somebody();
    const reader = await somebody();
    const judge = await moderator();
    const submitted = await author.client.songs.submit(sheet(unique()));
    const pending = await judge.client.moderation.get(submitted.id);
    await judge.client.moderation.review(submitted.id, pending.pending?.id ?? '', approve());
    await reader.client.songs.report(submitted.id, 'Letra com erro');

    const reported = await judge.client.moderation.get(submitted.id);
    expect(reported.reports).toMatchObject([
      { reporterName: reader.user.displayName, report: { reason: 'Letra com erro' } },
    ]);
    await judge.client.moderation.dismissReports(submitted.id, 'Sem fundamento');
    await expect(
      judge.client.moderation.dismissReports(submitted.id, 'De novo'),
    ).rejects.toMatchObject({ kind: 'conflict', message: 'no-open-report' });

    await judge.client.moderation.takeDown(submitted.id, 'Direitos');

    await expect(reader.client.songs.get(submitted.id)).rejects.toMatchObject({
      kind: 'not_found',
    });
    const actions = (await judge.client.moderation.queue()).history.map((entry) => entry.action);
    expect(actions).toEqual(
      expect.arrayContaining(['song-taken-down', 'reports-dismissed', 'version-approved']),
    );
  });

  it('carries a new version from the proposal to the reader and keeps the links', async () => {
    const author = await somebody();
    const judge = await moderator();
    const links = { youtube: 'https://youtu.be/abcDEF12_-3', spotify: null };
    const submitted = await author.client.songs.submit({ ...sheet(unique()), links });
    const first = await judge.client.moderation.get(submitted.id);
    await judge.client.moderation.review(submitted.id, first.pending?.id ?? '', approve());

    const proposed = await author.client.songs.proposeVersion(submitted.id, {
      chordPro: '[D]Segunda versão fictícia',
      originalKey: 'D',
    });
    await judge.client.moderation.review(submitted.id, proposed.id, approve());
    const spotify = 'https://open.spotify.com/track/0123456789abcdefABCDEF';
    await judge.client.moderation.setSongLinks(submitted.id, { youtube: null, spotify });

    const read = await author.client.songs.get(submitted.id);
    expect(read.latest).toMatchObject({ id: proposed.id, originalKey: 'D' });
    expect(read.song.links).toEqual({ youtube: null, spotify });
    await expect(author.client.moderation.setSongLinks(submitted.id, links)).rejects.toMatchObject({
      kind: 'forbidden',
    });
  });

  it('holds the links proposed with a version until the moderator approves it (BR19)', async () => {
    const author = await somebody();
    const judge = await moderator();
    const submitted = await author.client.songs.submit(sheet(unique()));
    const first = await judge.client.moderation.get(submitted.id);
    await judge.client.moderation.review(submitted.id, first.pending?.id ?? '', approve());
    const youtube = 'https://youtu.be/abcDEF12_-3';
    const spotify = 'https://open.spotify.com/track/0123456789abcdefABCDEF';

    const proposed = await author.client.songs.proposeVersion(submitted.id, {
      chordPro: '[D]Segunda versão fictícia',
      originalKey: 'D',
      links: { youtube, spotify },
    });

    expect(proposed.proposedLinks).toEqual({ youtube, spotify });
    expect((await author.client.songs.get(submitted.id)).song.links).toEqual({
      youtube: null,
      spotify: null,
    });
    const pending = await judge.client.moderation.get(submitted.id);
    expect(pending.pending?.proposedLinks).toEqual({ youtube, spotify });

    await judge.client.moderation.review(submitted.id, proposed.id, approve());

    expect((await author.client.songs.get(submitted.id)).song.links).toEqual({ youtube, spotify });
    const history = (await judge.client.moderation.queue()).history.filter(
      (entry) => entry.songId === submitted.id,
    );
    expect(history.map((entry) => entry.action)).toEqual(
      expect.arrayContaining(['version-approved', 'links-changed']),
    );
  });

  it('drops the links proposed with a version the moderator rejects', async () => {
    const author = await somebody();
    const judge = await moderator();
    const submitted = await author.client.songs.submit(sheet(unique()));
    const first = await judge.client.moderation.get(submitted.id);
    await judge.client.moderation.review(submitted.id, first.pending?.id ?? '', approve());
    const proposed = await author.client.songs.proposeVersion(submitted.id, {
      chordPro: '[D]Segunda versão fictícia',
      originalKey: 'D',
      links: { youtube: 'https://youtu.be/abcDEF12_-3' },
    });

    await judge.client.moderation.review(submitted.id, proposed.id, {
      kind: 'reject',
      reason: 'Link errado',
    });

    expect((await author.client.songs.get(submitted.id)).song.links.youtube).toBeNull();
  });

  it('holds the artists and tags proposed with a version until the moderator approves it (BR21)', async () => {
    const author = await somebody();
    const judge = await moderator();
    const submitted = await author.client.songs.submit(sheet(unique()));
    const first = await judge.client.moderation.get(submitted.id);
    await judge.client.moderation.review(submitted.id, first.pending?.id ?? '', approve());
    const artists = [unique(), unique()] as const;
    const tags = { moments: ['communion'], seasons: ['advent'], themes: ['mass'] } as const;

    const proposed = await author.client.songs.proposeVersion(submitted.id, {
      chordPro: '[D]Segunda versão fictícia',
      originalKey: 'D',
      tags,
      artists,
    });

    expect(proposed.proposedArtists).toEqual(artists);
    expect((await author.client.songs.get(submitted.id)).song.artist).toEqual(submitted.artist);
    expect(proposed.proposedTags).toEqual({ ...tags, genres: [] });
    expect((await author.client.songs.get(submitted.id)).song.tags).toMatchObject({
      moments: ['entrance'],
      seasons: [],
    });
    const pending = await judge.client.moderation.get(submitted.id);
    expect(pending.pending?.proposedArtists).toEqual(artists);
    expect(pending.pending?.proposedTags).toEqual({ ...tags, genres: [] });

    await judge.client.moderation.review(submitted.id, proposed.id, approve());

    const updated = (await author.client.songs.get(submitted.id)).song;
    expect(updated.artists.map(({ name }) => name)).toEqual(artists);
    expect(updated.artist).toBe(artists.join(' / '));
    const matches = await author.client.songs.search({ query: artists[1], page: 1, pageSize: 10 });
    expect(matches.items.map(({ id }) => id)).toContain(submitted.id);
    const byArtist = await author.client.songs.artists({
      query: artists[0],
      page: 1,
      pageSize: 10,
    });
    expect(byArtist.items).toContainEqual({ ...updated.artists[0], songCount: 1 });
    expect(updated.tags).toMatchObject(tags);
    const history = (await judge.client.moderation.queue()).history.filter(
      (entry) => entry.songId === submitted.id,
    );
    expect(history.map((entry) => entry.action)).toEqual(
      expect.arrayContaining(['version-approved', 'tags-changed']),
    );
  });

  it('drops the tags proposed with a version the moderator rejects, and keeps unchanged ones out', async () => {
    const author = await somebody();
    const judge = await moderator();
    const submitted = await author.client.songs.submit(sheet(unique()));
    const first = await judge.client.moderation.get(submitted.id);
    await judge.client.moderation.review(submitted.id, first.pending?.id ?? '', approve());
    const proposed = await author.client.songs.proposeVersion(submitted.id, {
      chordPro: '[D]Segunda versão fictícia',
      originalKey: 'D',
      artists: [unique()],
      tags: {
        moments: ['entrance'],
        seasons: ['lent'],
        themes: ['mass', 'fellowship'],
        genres: ['rock'],
      },
    });
    // A categoria Resenha/Fraternidade é exclusiva também na proposta (BR29).
    expect(proposed.proposedTags).toEqual({
      moments: [],
      seasons: [],
      themes: ['fellowship'],
      genres: ['rock'],
    });

    await judge.client.moderation.review(submitted.id, proposed.id, {
      kind: 'reject',
      reason: 'Categoria errada',
    });

    expect((await author.client.songs.get(submitted.id)).song.tags.themes).toEqual(['mass']);
    expect((await author.client.songs.get(submitted.id)).song.artist).toBe(submitted.artist);
    const same = await author.client.songs.proposeVersion(submitted.id, {
      artists: [submitted.artist],
      chordPro: '[E]Terceira versão fictícia',
      originalKey: 'E',
      tags: { moments: ['entrance'], seasons: [], themes: ['mass'] },
    });
    expect(same).not.toHaveProperty('proposedArtists');
    expect(same).not.toHaveProperty('proposedTags');
  });

  it('refuses a proposed tag the server does not know', async () => {
    const author = await somebody();
    const judge = await moderator();
    const submitted = await author.client.songs.submit(sheet(unique()));
    const first = await judge.client.moderation.get(submitted.id);
    await judge.client.moderation.review(submitted.id, first.pending?.id ?? '', approve());

    await expect(
      author.client.songs.proposeVersion(submitted.id, {
        chordPro: '[D]Segunda versão fictícia',
        originalKey: 'D',
        tags: { moments: ['nope'], seasons: [], themes: [] } as never,
      }),
    ).rejects.toMatchObject({ kind: 'validation' });
  });

  it('refuses a proposed link that is not of its service', async () => {
    const author = await somebody();
    const judge = await moderator();
    const submitted = await author.client.songs.submit(sheet(unique()));
    const first = await judge.client.moderation.get(submitted.id);
    await judge.client.moderation.review(submitted.id, first.pending?.id ?? '', approve());

    await expect(
      author.client.songs.proposeVersion(submitted.id, {
        chordPro: '[D]Segunda versão fictícia',
        originalKey: 'D',
        links: { spotify: 'https://youtu.be/abcDEF12_-3' },
      }),
    ).rejects.toMatchObject({ kind: 'validation' });
  });

  it('keeps everything from whoever is not a moderator', async () => {
    const author = await somebody();
    const submitted = await author.client.songs.submit(sheet(unique()));
    const forbidden = { kind: 'forbidden' };

    await expect(author.client.moderation.queue()).rejects.toMatchObject(forbidden);
    await expect(author.client.moderation.get(submitted.id)).rejects.toMatchObject(forbidden);
    await expect(author.client.moderation.takeDown(submitted.id, 'x')).rejects.toMatchObject(
      forbidden,
    );
    expect(author.ends()).toBe(0);
  });
});
