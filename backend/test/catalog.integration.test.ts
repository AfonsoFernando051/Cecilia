import type { Page, SongDetail } from '@missa/api-client';
import type { ArtistSummary, CatalogSong, SongVersion } from '@missa/domain';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness';
import { errorMessage, ministryFixtures } from './ministry-fixtures';

let api: Harness;
const { account } = ministryFixtures(() => api);

beforeAll(async () => {
  api = await startHarness();
}, 30_000);

afterAll(async () => {
  await api?.stop();
});

/** Conteúdo fictício. */
const sheet = '{title: Canção de teste}\n[G]Letra fictícia para [D]teste';
const submission = (title = `Canção ${randomUUID()}`) => ({
  title,
  artists: ['Autor fictício'],
  chordPro: sheet,
  originalKey: 'G',
  moments: ['entrance'],
  themes: ['mass'],
});

const submit = (token: string, body: Record<string, unknown> = submission()) =>
  api.request('/songs/submissions', token, { body });

async function submitted(
  token: string,
  title?: string,
  artists?: readonly string[],
): Promise<CatalogSong> {
  const response = await submit(token, { ...submission(title), ...(artists ? { artists } : {}) });
  expect(response.status).toBe(201);
  return (await response.json()) as CatalogSong;
}

/** A moderação tem testes próprios; aqui o banco arruma o estado de que a busca precisa. */
async function publish(songId: string, seasons: readonly string[] = []) {
  await api.database.query("UPDATE songs SET status = 'published', seasons = $2 WHERE id = $1", [
    songId,
    seasons,
  ]);
  await api.database.query("UPDATE song_versions SET status = 'published' WHERE song_id = $1", [
    songId,
  ]);
}

async function published(token: string, title?: string) {
  const song = await submitted(token, title);
  await publish(song.id);
  return song;
}

const detail = async (token: string, songId: string) => {
  const response = await api.request(`/songs/${songId}`, token);
  expect(response.status).toBe(200);
  return (await response.json()) as SongDetail;
};

const search = async (token: string, parameters: Record<string, string>) => {
  const query = new URLSearchParams(parameters).toString();
  const response = await api.request(`/songs?${query}`, token);
  expect(response.status).toBe(200);
  return (await response.json()) as Page<CatalogSong>;
};

const propose = (token: string, songId: string, body: Record<string, unknown> = {}) =>
  api.request(`/songs/${songId}/versions`, token, {
    body: { chordPro: '[A]Outra letra fictícia', originalKey: 'A', ...body },
  });

describe('submitting a song', () => {
  it('keeps the liturgical seasons it is marked for, without repeating them', async () => {
    const { token } = await account();

    const response = await submit(token, {
      ...submission(),
      seasons: ['advent', 'advent', 'lent'],
    });

    expect(response.status).toBe(201);
    const song = (await response.json()) as CatalogSong;
    expect((await detail(token, song.id)).song.tags.seasons).toEqual(['advent', 'lent']);
  });

  it('refuses a season that does not exist', async () => {
    const { token } = await account();

    expect((await submit(token, { ...submission(), seasons: ['summer'] })).status).toBe(400);
  });

  it('keeps it pending and visible only to its author', async () => {
    const author = await account();
    const other = await account();

    const response = await submit(author.token, submission('  Canção de Entrada  '));

    expect(response.status).toBe(201);
    const song = (await response.json()) as CatalogSong;
    expect(song).toEqual({
      id: expect.any(String),
      title: 'Canção de Entrada',
      artist: 'Autor fictício',
      artists: [{ id: expect.any(String), name: 'Autor fictício' }],
      status: 'pending',
      submittedBy: author.userId,
      tags: { moments: ['entrance'], seasons: [], themes: ['mass'], genres: [], celebrations: [] },
      links: { youtube: null, spotify: null },
    });
    const found = await detail(author.token, song.id);
    expect(found.latest).toMatchObject({ revision: 1, status: 'pending', chordPro: sheet });
    expect(found.canPropose).toBe(false);
    expect((await api.request(`/songs/${song.id}`, other.token)).status).toBe(404);
    expect((await search(other.token, { query: 'Canção de Entrada' })).total).toBe(0);
  });

  it('keeps the lowest and the highest notes of the melody, when the author knows them (BR54)', async () => {
    const { token } = await account();
    const melody = { lowest: 57, highest: 74 };

    const known = (await (await submit(token, { ...submission(), melody })).json()) as CatalogSong;
    const unknown = (await (await submit(token, submission())).json()) as CatalogSong;

    expect((await detail(token, known.id)).latest.melody).toEqual(melody);
    expect((await detail(token, unknown.id)).latest).not.toHaveProperty('melody');
  });

  it('refuses notes that make no melody', async () => {
    const { token } = await account();
    for (const melody of [
      { lowest: 74, highest: 57 },
      { lowest: 40, highest: 80 },
      { lowest: 10, highest: 20 },
      { lowest: 57 },
      { lowest: 57.5, highest: 60 },
    ]) {
      expect((await submit(token, { ...submission(), melody })).status).toBe(400);
    }
  });

  it('keeps the categories the author chose, once each, and none when not given', async () => {
    const { token } = await account();

    const themed = await submit(token, {
      ...submission(),
      themes: ['our_lady', 'mass', 'adoration', 'our_lady'],
    });

    expect(themed.status).toBe(201);
    expect(((await themed.json()) as CatalogSong).tags.themes).toEqual([
      'mass',
      'adoration',
      'our_lady',
    ]);
    const plain = await submit(token, { ...submission(), themes: undefined });
    expect(((await plain.json()) as CatalogSong).tags).toMatchObject({ moments: [], themes: [] });
  });

  it('refuses broken sheets, unknown keys and fields the client cannot set', async () => {
    const { token } = await account();
    const invalid = [
      { ...submission(), chordPro: '[C aberto' },
      { ...submission(), chordPro: '   ' },
      { ...submission(), chordPro: 'x'.repeat(20_001) },
      { ...submission(), originalKey: 'H' },
      { ...submission(), title: ' ' },
      { ...submission(), artists: [] },
      { ...submission(), artists: ['  '] },
      { ...submission(), artists: ['A', 'B', 'C', 'D', 'E', 'F'] },
      { ...submission(), artists: ['A'.repeat(100), 'B'.repeat(100), 'C'] },
      { ...submission(), moments: ['recreio'] },
      { ...submission(), themes: ['sertanejo'] },
      {
        ...submission(),
        themes: [
          'adoration',
          'adoration',
          'animation',
          'moments',
          'holy_spirit',
          'our_lady',
          'fellowship',
          'animation',
        ],
      },
      { ...submission(), status: 'published' },
      { ...submission(), submittedBy: randomUUID() },
    ];

    for (const body of invalid) {
      expect((await submit(token, body)).status).toBe(400);
    }
    expect(
      (await api.request('/songs/submissions', undefined, { body: submission() })).status,
    ).toBe(401);
  });
});

describe('searching the public catalog', () => {
  it('finds published songs ignoring case and accents, with filters and pages', async () => {
    const { token } = await account();
    const marker = `marcador${randomUUID().slice(0, 8)}`;
    const first = await published(token, `Comunhão Ágape ${marker}`);
    const second = await published(token, `Bênção Final ${marker}`);
    await publish(second.id, ['advent']);
    await submitted(token, `Pendente ${marker}`);

    const all = await search(token, { query: marker.toUpperCase() });

    expect(all.items.map((song) => song.id)).toEqual([second.id, first.id]);
    expect(all).toMatchObject({ total: 2, page: 1, pageSize: 20 });
    expect((await search(token, { query: `comunhao agape ${marker}` })).total).toBe(1);
    expect((await search(token, { query: marker, season: 'advent' })).items).toHaveLength(1);
    expect((await search(token, { query: marker, moment: 'communion' })).total).toBe(0);
    const page = await search(token, { query: marker, page: '2', pageSize: '1' });
    expect(page.items.map((song) => song.id)).toEqual([first.id]);
    expect(page.total).toBe(2);
  });

  it('puts the whole word first, then the start of a word, then pieces of words', async () => {
    const { token } = await account();
    const marker = `marcador${randomUUID().slice(0, 8)}`;
    const inside = await published(token, `Zé x${marker}`);
    const prefix = await published(token, `Ave ${marker}a`);
    const prefixAtStart = await published(token, `${marker}a final`);
    const word = await published(token, `Ave ${marker}`);
    const start = await published(token, `${marker} final`);

    const found = await search(token, { query: marker });

    // A palavra inteira vem antes da que só começa pelo termo ("senhor" antes de "senhora").
    expect(found.items.map((song) => song.id)).toEqual([
      start.id,
      word.id,
      prefixAtStart.id,
      prefix.id,
      inside.id,
    ]);
  });

  it('says the original key and revision of the published version, not of a proposal', async () => {
    const { token } = await account();
    const marker = randomUUID();
    const { id } = (await (
      await submit(token, { ...submission(marker), originalKey: 'D' })
    ).json()) as CatalogSong;
    await publish(id);
    await propose(token, id, { chordPro: sheet, originalKey: 'E' });

    const found = await search(token, { query: marker });

    expect(found.items).toMatchObject([{ current: { originalKey: 'D', revision: 1 } }]);
  });

  it('filters by category, alone or with the other filters', async () => {
    const { token } = await account();
    const marker = `marcador${randomUUID().slice(0, 8)}`;
    const adoration = await published(token, `Adoração ${marker}`);
    const lady = await published(token, `Maria ${marker}`);
    await api.database.query("UPDATE songs SET themes = ARRAY['adoration'] WHERE id = $1", [
      adoration.id,
    ]);
    await api.database.query(
      "UPDATE songs SET themes = ARRAY['our_lady', 'animation'] WHERE id = $1",
      [lady.id],
    );

    expect((await search(token, { query: marker, theme: 'adoration' })).items).toMatchObject([
      { id: adoration.id, tags: { themes: ['adoration'] } },
    ]);
    expect((await search(token, { query: marker, theme: 'animation' })).total).toBe(1);
    expect((await search(token, { query: marker, theme: 'holy_spirit' })).total).toBe(0);
    expect(
      (await search(token, { query: marker, theme: 'our_lady', moment: 'entrance' })).total,
    ).toBe(1);
    expect((await search(token, { query: marker, theme: 'our_lady', moment: 'final' })).total).toBe(
      0,
    );
    expect((await search(token, { query: marker })).total).toBe(2);
    expect((await api.request('/songs?theme=sertanejo', token)).status).toBe(400);
  });

  it('keeps a fellowship song out of every other category, moment and season (BR29)', async () => {
    const { token } = await account();
    const marker = `marcador${randomUUID().slice(0, 8)}`;
    const response = await submit(token, {
      ...submission(`Resenha ${marker}`),
      moments: ['entrance'],
      seasons: ['advent'],
      themes: ['mass', 'adoration', 'fellowship'],
    });
    const sent = (await response.json()) as CatalogSong;
    expect(sent.tags).toEqual({
      moments: [],
      seasons: [],
      themes: ['fellowship'],
      genres: [],
      celebrations: [],
    });
    await publish(sent.id);
    const mass = await published(token, `Missa ${marker}`);
    await api.database.query("UPDATE songs SET themes = ARRAY['mass'] WHERE id = $1", [mass.id]);

    expect((await search(token, { query: marker, theme: 'fellowship' })).items).toMatchObject([
      { id: sent.id },
    ]);
    for (const theme of ['mass', 'animation', 'adoration', 'moments', 'holy_spirit', 'our_lady']) {
      const found = await search(token, { query: marker, theme });
      expect(
        found.items.map((song) => song.id),
        theme,
      ).not.toContain(sent.id);
    }
    for (const moment of ['entrance', 'final']) {
      const found = await search(token, { query: marker, moment });
      expect(
        found.items.map((song) => song.id),
        moment,
      ).not.toContain(sent.id);
    }
    expect(
      (await search(token, { query: marker, season: 'advent' })).items.map((song) => song.id),
    ).not.toContain(sent.id);
  });

  it('finds a fellowship song by its genre (BR83)', async () => {
    const { token } = await account();
    const marker = `marcador${randomUUID().slice(0, 8)}`;
    const sent = (await (
      await submit(token, {
        ...submission(`Resenha ${marker}`),
        moments: [],
        themes: ['fellowship'],
        genres: ['reggae', 'rock'],
      })
    ).json()) as CatalogSong;
    expect(sent.tags.genres).toEqual(['rock', 'reggae']);
    await publish(sent.id);

    expect(
      (await search(token, { query: marker, theme: 'fellowship', genre: 'rock' })).items,
    ).toMatchObject([{ id: sent.id, tags: { genres: ['rock', 'reggae'] } }]);
    expect((await search(token, { query: marker, genre: 'sertanejo' })).total).toBe(0);
    expect((await api.request('/songs?genre=polca', token)).status).toBe(400);
    await expect(
      api.database.query("UPDATE songs SET themes = ARRAY['mass'] WHERE id = $1", [sent.id]),
    ).rejects.toThrow();
    await expect(
      api.database.query("UPDATE songs SET genres = ARRAY['polca'] WHERE id = $1", [sent.id]),
    ).rejects.toThrow();
  });

  it('refuses at the database a fellowship song with another category, moment or season', async () => {
    const { token } = await account();
    const song = await published(token, `Banco ${randomUUID().slice(0, 8)}`);
    const update = (set: string) =>
      api.database.query(`UPDATE songs SET ${set} WHERE id = $1`, [song.id]);

    await expect(update("themes = ARRAY['fellowship', 'adoration']")).rejects.toThrow();
    await expect(
      update("themes = ARRAY['fellowship'], moments = ARRAY['entrance']"),
    ).rejects.toThrow();
    await expect(
      update("themes = ARRAY['fellowship'], seasons = ARRAY['advent']"),
    ).rejects.toThrow();
    await expect(
      update("themes = ARRAY['fellowship'], moments = '{}', seasons = '{}'"),
    ).resolves.toBeDefined();
  });

  it('filters the songs of the Mass by the Mass category', async () => {
    const { token } = await account();
    const marker = `marcador${randomUUID().slice(0, 8)}`;
    const mass = await published(token, `Missa ${marker}`);
    const retreat = await published(token, `Retiro ${marker}`);
    await api.database.query("UPDATE songs SET themes = ARRAY['mass'] WHERE id = $1", [mass.id]);
    await api.database.query("UPDATE songs SET themes = ARRAY['animation'] WHERE id = $1", [
      retreat.id,
    ]);

    expect((await search(token, { query: marker, theme: 'mass' })).items).toMatchObject([
      { id: mass.id, tags: { themes: ['mass'] } },
    ]);
    expect((await search(token, { query: marker, theme: 'mass', moment: 'entrance' })).total).toBe(
      1,
    );
    expect((await search(token, { query: marker })).total).toBe(2);
  });

  it('filters the songs by artist id, whichever artist of the credit it is', async () => {
    const { token } = await account();
    const marker = `Artista${randomUUID().slice(0, 8)}`;
    const solo = await submitted(token, `Solo ${marker}`, [marker]);
    const duet = await submitted(token, `Dueto ${marker}`, [marker, `${marker} Convidado`]);
    const other = await submitted(token, `Outra ${marker}`, [`${marker} Convidado`]);
    for (const song of [solo, duet, other]) await publish(song.id);
    const [artistId] = solo.artists.map(({ id }) => id);

    const found = await search(token, { artistId: artistId ?? '' });

    expect(found.items.map((song) => song.id).sort()).toEqual([solo.id, duet.id].sort());
    expect(found.items.every((song) => song.artists.length >= 1)).toBe(true);
    expect((await search(token, { artistId: randomUUID() })).total).toBe(0);
    expect((await api.request('/songs?artistId=nao-e-id', token)).status).toBe(400);
  });

  it('reuses an artist by name, ignoring case, accents and spaces, and keeps the order', async () => {
    const { token } = await account();
    const marker = `Coral${randomUUID().slice(0, 8)}`;
    const first = await submitted(token, `A ${marker}`, [`Ágape ${marker}`]);
    const second = await submitted(token, `B ${marker}`, [
      `Novo ${marker}`,
      `  AGAPE   ${marker} `,
    ]);

    expect(second.artist).toBe(`Novo ${marker} / AGAPE ${marker}`);
    expect(second.artists.map(({ name }) => name)).toEqual([`Novo ${marker}`, `Ágape ${marker}`]);
    expect(second.artists[1]?.id).toBe(first.artists[0]?.id);
    expect((await detail(token, second.id)).song.artists).toEqual(second.artists);
  });

  it('treats the query as plain text and limits the page size', async () => {
    const { token } = await account();
    await published(token);

    expect((await search(token, { query: '%' })).total).toBe(0);
    expect((await search(token, { query: '_' })).total).toBe(0);
    expect(await search(token, { pageSize: '1000', page: '0' })).toMatchObject({
      page: 1,
      pageSize: 100,
    });
    expect((await api.request('/songs?moment=recreio', token)).status).toBe(400);
    expect((await api.request('/songs')).status).toBe(401);
  });

  it('does not tell others who submitted a published song', async () => {
    const author = await account();
    const reader = await account();
    const song = await published(author.token);

    const seen = await detail(reader.token, song.id);

    expect(seen.song).not.toHaveProperty('submittedBy');
    expect(seen).toMatchObject({ canPropose: false, proposed: null, reportedByMe: false });
    expect((await detail(author.token, song.id)).song.submittedBy).toBe(author.userId);
  });
});

describe('proposing a new version', () => {
  it('adds a pending version only for its author, keeping the published one in use', async () => {
    const author = await account();
    const reader = await account();
    const song = await published(author.token);
    expect((await detail(author.token, song.id)).canPropose).toBe(true);

    const response = await propose(author.token, song.id);

    expect(response.status).toBe(201);
    const proposal = (await response.json()) as SongVersion;
    expect(proposal).toMatchObject({ songId: song.id, revision: 2, status: 'pending' });
    const mine = await detail(author.token, song.id);
    expect(mine.latest.revision).toBe(1);
    expect(mine.proposed?.id).toBe(proposal.id);
    expect(mine.canPropose).toBe(false);
    expect((await detail(reader.token, song.id)).proposed).toBeNull();
    const path = `/songs/${song.id}/versions/${proposal.id}`;
    expect((await api.request(path, author.token)).status).toBe(200);
    expect((await api.request(path, reader.token)).status).toBe(404);
  });

  it('shows pending content to moderators', async () => {
    const author = await account();
    const moderator = await account();
    await api.database.query('UPDATE users SET is_moderator = true WHERE id = $1', [
      moderator.userId,
    ]);
    const song = await submitted(author.token);

    expect((await detail(moderator.token, song.id)).latest.status).toBe('pending');
  });

  it('lets the moderation propose a version of a song someone else sent (BR06)', async () => {
    const author = await account();
    const moderator = await account();
    await api.database.query('UPDATE users SET is_moderator = true WHERE id = $1', [
      moderator.userId,
    ]);
    const song = await published(author.token);
    expect((await detail(moderator.token, song.id)).canPropose).toBe(true);

    const response = await propose(moderator.token, song.id);

    expect(response.status).toBe(201);
    const proposal = (await response.json()) as SongVersion;
    expect((await detail(author.token, song.id)).proposed?.id).toBe(proposal.id);
    expect((await detail(author.token, song.id)).canPropose).toBe(false);
    expect((await propose(author.token, song.id)).status).toBe(409);
  });

  it('leaves a song of the initial catalog, which has no author, to the moderation', async () => {
    const member = await account();
    const moderator = await account();
    await api.database.query('UPDATE users SET is_moderator = true WHERE id = $1', [
      moderator.userId,
    ]);
    const song = await published(member.token);
    await api.database.query('UPDATE songs SET submitted_by = NULL WHERE id = $1', [song.id]);

    expect((await detail(member.token, song.id)).canPropose).toBe(false);
    expect((await propose(member.token, song.id)).status).toBe(403);
    expect((await detail(moderator.token, song.id)).canPropose).toBe(true);
    expect((await propose(moderator.token, song.id)).status).toBe(201);
  });

  it('refuses anyone but the author or the moderation, a second proposal and unpublished songs', async () => {
    const author = await account();
    const reader = await account();
    const song = await published(author.token);
    const pending = await submitted(author.token);

    expect((await propose(reader.token, song.id)).status).toBe(403);
    expect((await propose(author.token, pending.id)).status).toBe(409);
    expect((await propose(reader.token, pending.id)).status).toBe(404);
    expect((await propose(author.token, randomUUID())).status).toBe(404);
    expect((await propose(author.token, song.id, { chordPro: '[C aberto' })).status).toBe(400);
    expect((await propose(author.token, song.id)).status).toBe(201);
    expect((await propose(author.token, song.id)).status).toBe(409);
  });

  it('accepts only one of simultaneous proposals', async () => {
    const author = await account();
    const song = await published(author.token);
    // Gravação lenta só neste teste, para os pedidos se sobreporem sempre.
    await api.database.query(
      `CREATE FUNCTION slow_version() RETURNS trigger LANGUAGE plpgsql
       AS 'BEGIN PERFORM pg_sleep(0.2); RETURN NEW; END'`,
    );
    await api.database.query(
      `CREATE TRIGGER slow_version BEFORE INSERT ON song_versions
       FOR EACH ROW EXECUTE FUNCTION slow_version()`,
    );
    try {
      const responses = await Promise.all(
        Array.from({ length: 4 }, () => propose(author.token, song.id)),
      );

      expect(responses.map((response) => response.status).sort()).toEqual([201, 409, 409, 409]);
    } finally {
      await api.database.query('DROP TRIGGER slow_version ON song_versions');
      await api.database.query('DROP FUNCTION slow_version');
    }
  });

  it('only reads a version through its own song, and not after removal', async () => {
    const { token } = await account();
    const song = await published(token);
    const other = await published(token);
    const version = (await detail(token, song.id)).latest;

    expect((await api.request(`/songs/${other.id}/versions/${version.id}`, token)).status).toBe(
      404,
    );
    await api.database.query("UPDATE songs SET status = 'removed' WHERE id = $1", [song.id]);
    expect((await api.request(`/songs/${song.id}/versions/${version.id}`, token)).status).toBe(404);
    expect((await api.request(`/songs/${song.id}`, token)).status).toBe(404);
  });
});

describe('submitting a version of another song (BR58)', () => {
  it('waits for the moderation and then shows up in the search as a version', async () => {
    const { token } = await account();
    const reader = await account();
    const main = await published(token);
    const input = submission(main.title);

    const response = await submit(token, {
      ...input,
      artists: ['Outra banda fictícia'],
      versionOf: { songId: main.id, kind: 'complete' },
    });

    expect(response.status).toBe(201);
    const version = (await response.json()) as CatalogSong;
    const versionOf = {
      kind: 'complete',
      main: { id: main.id, title: main.title, artist: main.artist },
    };
    expect(version.versionOf).toEqual(versionOf);
    expect((await detail(reader.token, main.id)).otherVersions).toEqual([]);

    await publish(version.id);

    expect((await detail(reader.token, main.id)).otherVersions).toEqual([
      {
        songId: version.id,
        title: main.title,
        artist: 'Outra banda fictícia',
        principal: false,
        kind: 'complete',
        originalKey: input.originalKey,
      },
    ]);
    const { items } = await search(reader.token, { query: main.title });
    expect(items.find(({ id }) => id === version.id)?.versionOf).toEqual(versionOf);
    expect(items.find(({ id }) => id === main.id)).not.toHaveProperty('versionOf');
  });

  it('refuses a principal song that is not published, storing nothing', async () => {
    const { token } = await account();
    const pending = (await (await submit(token, submission())).json()) as CatalogSong;
    const title = `Canção ${randomUUID()}`;

    const response = await submit(token, {
      ...submission(title),
      versionOf: { songId: pending.id, kind: 'riff' },
    });

    expect(response.status).toBe(400);
    const { rows } = await api.database.query('SELECT 1 FROM songs WHERE title = $1', [title]);
    expect(rows).toEqual([]);
  });
});

describe('reporting a song', () => {
  const report = (token: string, songId: string, reason = 'Conferir a autorização') =>
    api.request(`/songs/${songId}/reports`, token, { body: { reason } });

  it('records one open report per person and song', async () => {
    const author = await account();
    const reader = await account();
    const song = await published(author.token);

    expect((await report(reader.token, song.id)).status).toBe(204);
    expect((await detail(reader.token, song.id)).reportedByMe).toBe(true);
    expect((await detail(author.token, song.id)).reportedByMe).toBe(false);
    const again = await report(reader.token, song.id);
    expect(again.status).toBe(409);
    expect(await errorMessage(again)).toBe('already-reported');
    expect((await report(reader.token, song.id, ' ')).status).toBe(400);
  });

  it('only accepts reports of published songs the person can see', async () => {
    const author = await account();
    const reader = await account();
    const pending = await submitted(author.token);

    expect((await report(reader.token, pending.id)).status).toBe(404);
    expect((await report(author.token, pending.id)).status).toBe(409);
  });
});

describe('listing the artists of the public catalog', () => {
  const listArtists = async (token: string, parameters: Record<string, string>) => {
    const query = new URLSearchParams(parameters).toString();
    const response = await api.request(`/artists?${query}`, token);
    expect(response.status).toBe(200);
    return (await response.json()) as Page<ArtistSummary>;
  };

  it('counts only published songs, finds by part of the name and pages', async () => {
    const { token } = await account();
    const marker = `Coral${randomUUID().slice(0, 8)}`;
    const first = await submitted(token, `A ${marker}`, [`Ágape ${marker}`]);
    const second = await submitted(token, `B ${marker}`, [`Ágape ${marker}`, `Dupla ${marker}`]);
    await submitted(token, `C ${marker}`, [`Só pendente ${marker}`]);
    await publish(first.id);
    await publish(second.id);

    const found = await listArtists(token, { query: `agape ${marker.toUpperCase()}` });

    expect(found.items).toEqual([
      { id: first.artists[0]?.id, name: `Ágape ${marker}`, songCount: 2 },
    ]);
    expect(found).toMatchObject({ total: 1, page: 1, pageSize: 20 });
    expect((await listArtists(token, { query: `pendente ${marker}` })).total).toBe(0);
    expect((await listArtists(token, { query: `dupla ${marker}` })).items[0]?.songCount).toBe(1);
    expect(await listArtists(token, { query: marker, page: '2', pageSize: '1' })).toMatchObject({
      total: 2,
      page: 2,
      pageSize: 1,
    });
  });

  it('reads one artist, and hides one without published songs', async () => {
    const { token } = await account();
    const marker = `Solo${randomUUID().slice(0, 8)}`;
    const song = await submitted(token, `A ${marker}`, [marker]);
    const id = song.artists[0]?.id ?? '';

    expect((await api.request(`/artists/${id}`, token)).status).toBe(404);
    await publish(song.id);
    const response = await api.request(`/artists/${id}`, token);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ id, name: marker, songCount: 1 });
    expect((await api.request('/artists/nao-e-id', token)).status).toBe(400);
  });

  it('answers 401 without a session', async () => {
    expect((await api.request('/artists', undefined)).status).toBe(401);
    expect((await api.request(`/artists/${randomUUID()}`, undefined)).status).toBe(401);
  });
});
