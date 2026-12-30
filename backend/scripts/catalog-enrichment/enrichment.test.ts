import { describe, expect, it, vi } from 'vitest';
import { BatchError, decodeCsv, encodeCsv, validate, type Proposal } from './proposals';
import { chooseSpotify, chooseYoutube, SearchPaused } from './providers';
import { SearchJournal } from './journal';
import { fillEmpty } from './apply';
import type { CatalogSong } from '@missa/domain';

const row: Proposal = {
  id: '00000000-0000-4000-8000-000000000001',
  título: 'Canção, "teste"',
  artista: 'Coral Azul',
  youtube: '',
  spotify: '',
  categorias: 'Missa',
  momentos: 'Entrada',
  confiança: 'alta',
  motivo: 'Teste,\ncom aspas "duplas".',
};
const song: CatalogSong = {
  id: row.id,
  title: row.título,
  artist: row.artista,
  artists: [],
  status: 'published',
  links: { youtube: null, spotify: null },
  tags: { moments: [], themes: [], seasons: [], genres: [], celebrations: [] },
};
it('reads YouTube titles and channel names written with HTML entities', () => {
  const escaped = {
    ...video,
    snippet: { title: 'Luz &amp; Paz - Deus d&#39;Amor', channelTitle: 'Luz &amp; Paz' },
  };
  expect(chooseYoutube({ title: "Deus d'Amor", artist: 'Luz & Paz' }, [escaped])).toBe(
    'https://www.youtube.com/watch?v=abcDEF12_-3',
  );
});
describe('reviewed CSV', () => {
  it('round trips quoted cells, BOM and CRLF', () =>
    expect(decodeCsv('\uFEFF' + encodeCsv([row]))).toEqual([row]));
  it('rejects a duplicate, an unknown label, invalid service link and inconsistent Mass tags', () => {
    expect(() => decodeCsv(encodeCsv([row, row]))).toThrow();
    for (const change of [
      { categorias: 'inventada' },
      { momentos: '' },
      { categorias: 'Adoração' },
      { categorias: 'Resenha/Fraternidade|Adoração', momentos: '' },
      { categorias: 'Resenha/Fraternidade' },
      { spotify: 'https://example.test' },
    ])
      expect(() => validate({ ...row, ...change })).toThrow();
    expect(() =>
      validate({ ...row, confiança: 'baixa', categorias: '', momentos: '' }),
    ).not.toThrow();
    expect(validate({ ...row, categorias: 'Resenha/Fraternidade', momentos: '' })).toMatchObject({
      themes: ['fellowship'],
      moments: [],
    });
  });
  it('fills only empty fields and quarantines conflicting concurrent edits', () => {
    const tags = { ...song.tags, seasons: ['lent'] as const };
    expect(fillEmpty({ ...song, tags }, row)).toMatchObject({
      tags: { seasons: ['lent'], moments: ['entrance'], themes: ['mass'] },
    });
    expect(fillEmpty({ ...song, tags: { ...tags, themes: ['animation'] } }, row)).toBeNull();
    expect(
      fillEmpty({ ...song, tags: { ...tags, moments: ['entrance'], themes: ['mass'] } }, row),
    ).toMatchObject({ changed: false });
  });
  it('writes the links of a song still awaiting classification, but none of its tags', () => {
    const unclassified = { ...row, confiança: 'baixa', youtube: 'https://youtu.be/abcDEF12_-3' };
    expect(fillEmpty(song, unclassified)).toEqual({
      links: { youtube: unclassified.youtube, spotify: null },
      tags: song.tags,
      changed: true,
    });
    expect(fillEmpty(song, { ...unclassified, youtube: '' })).toMatchObject({ changed: false });
  });
});
const credit = { title: 'Canção', artist: 'Coral Azul' };
const track = {
  name: 'CANCAO (Ao Vivo)',
  artists: [{ name: 'Coral Azul' }],
  external_urls: { spotify: 'https://open.spotify.com/track/1234567890123456789012' },
};
const video = {
  id: { videoId: 'abcDEF12_-3' },
  snippet: { title: 'Coral Azul - Canção (feat. B)', channelTitle: 'Coral Azul - Topic' },
};
describe('recording identity', () => {
  it('requires title and performer and uses the Spotify track URL', () => {
    expect(chooseSpotify(credit, [track])).toBe(track.external_urls.spotify);
    expect(chooseSpotify({ ...credit, artist: 'Compositor' }, [track])).toBeNull();
    expect(chooseSpotify(credit, [{ ...track, name: 'Outra canção' }])).toBeNull();
  });
  it('prefers official channels and excludes lessons, karaoke and unrelated performers', () => {
    const official = {
      id: { videoId: '98765432109' },
      snippet: { ...video.snippet, channelTitle: 'Coral Azul Oficial' },
    };
    expect(chooseYoutube(credit, [video, official])).toBe(
      'https://www.youtube.com/watch?v=98765432109',
    );
    for (const title of [
      'Canção - Playback',
      'Videoaula Canção',
      'Canção (Karaokê)',
      'Canção (feat. B) - Playback',
    ])
      expect(
        chooseYoutube(credit, [{ ...video, snippet: { ...video.snippet, title } }]),
      ).toBeNull();
    expect(chooseYoutube({ ...credit, artist: 'Compositor' }, [video])).toBeNull();
  });
});
describe('resumable API searches', () => {
  it('remembers empty answers, honors the daily budget and resumes next Pacific day', async () => {
    let time = Date.parse('2026-12-10T07:59Z');
    const journal = new SearchJournal(':memory:', () => time, 1);
    const search = vi.fn(async () => []);
    const answered = { state: 'searched', candidates: [] };
    expect(await journal.lookup('youtube', credit, search)).toEqual(answered);
    expect(await journal.lookup('youtube', credit, search)).toEqual(answered);
    const another = { ...credit, title: 'Outra' };
    expect((await journal.lookup('youtube', another, search)).state).toBe('pending');
    time += 120000;
    expect(await journal.lookup('youtube', another, search)).toEqual(answered);
    expect(search).toHaveBeenCalledTimes(2);
    journal.close();
  });
  it('keeps the candidates so a later matching rule needs no new search', async () => {
    const journal = new SearchJournal(':memory:');
    await journal.lookup('youtube', credit, async () => [video]);
    expect(await journal.lookup('youtube', credit)).toEqual({
      state: 'searched',
      candidates: [video],
    });
    journal.close();
  });
  it('persists Spotify Retry-After for all songs without caching it as a miss', async () => {
    let time = 1000;
    const journal = new SearchJournal(':memory:', () => time);
    const search = vi
      .fn(async (): Promise<unknown[]> => [])
      .mockRejectedValueOnce(new SearchPaused('rate', 60));
    expect((await journal.lookup('spotify', credit, search)).state).toBe('pending');
    expect((await journal.lookup('spotify', { ...credit, title: 'Outra' }, search)).state).toBe(
      'pending',
    );
    time += 60000;
    expect((await journal.lookup('spotify', credit, search)).state).toBe('searched');
    expect(search).toHaveBeenCalledTimes(2);
    journal.close();
  });
});

it('rejects a partial coauthor credit and prefers an explicitly official channel over an unmarked channel', () => {
  expect(chooseSpotify({ ...credit, artist: 'Outro / Coral Azul' }, [track])).toBeNull();
  expect(chooseYoutube({ ...credit, artist: 'Outro / Coral Azul' }, [video])).toBeNull();
  const ordinary = { ...video, snippet: { ...video.snippet, channelTitle: 'Coral Azul' } };
  const official = {
    id: { videoId: '98765432109' },
    snippet: { ...video.snippet, channelTitle: 'Coral Azul Oficial' },
  };
  expect(chooseYoutube(credit, [ordinary, official])).toBe(
    'https://www.youtube.com/watch?v=98765432109',
  );
});
it('escapes spreadsheet formula prefixes in exported text and recovers the original title', () => {
  for (const title of ['=1+2', "'=literal", ' @alvo', '+1', '-1']) {
    const csv = encodeCsv([{ ...row, título: title }]);
    expect(csv).toContain('"\'' + title + '"');
    expect(decodeCsv(csv)[0]?.título).toBe(title);
  }
});

it('keeps a Spotify service failure retryable and reuses searches already completed', async () => {
  const journal = new SearchJournal(':memory:');
  const failure = vi.fn(async () => {
    throw new BatchError('Spotify respondeu HTTP 503');
  });
  const outcome = await journal.lookup('spotify', credit, failure);
  expect(outcome).toEqual({ state: 'pending', note: 'Spotify respondeu HTTP 503' });
  expect((await journal.lookup('spotify', { ...credit, title: 'Outro' }, failure)).state).toBe(
    'pending',
  );
  expect(failure).toHaveBeenCalledTimes(1);
  journal.close();
});

const upload = (title: string, channelTitle: string, videoId = 'abcDEF12_-3') => ({
  id: { videoId },
  snippet: { title, channelTitle },
});
const watch = 'https://www.youtube.com/watch?v=abcDEF12_-3';

it('treats "Pe." as "Padre" and ignores the SCJ suffix in performer names', () => {
  const priest = { title: 'Canção', artist: 'Pe. Exemplo' };
  expect(chooseSpotify(priest, [{ ...track, artists: [{ name: 'Padre Exemplo, SCJ' }] }])).toBe(
    track.external_urls.spotify,
  );
  expect(chooseYoutube(priest, [upload('Padre Exemplo, scj - Canção', 'Padre Exemplo, scj')])).toBe(
    watch,
  );
});

describe('publisher channels', () => {
  it('accepts a known publisher only when the video title names the performer and the song', () => {
    expect(chooseYoutube(credit, [upload('Coral Azul - Canção', 'Paulinas-COMEP')])).toBe(watch);
    expect(chooseYoutube(credit, [upload('Coral Azul | Canção', 'Música Canção Nova')])).toBe(
      watch,
    );
    for (const title of ['Canção', 'Coral Verde - Canção', 'Coral Azul - Canção (Playback)'])
      expect(chooseYoutube(credit, [upload(title, 'Paulinas-COMEP')])).toBeNull();
    expect(chooseYoutube(credit, [upload('Coral Azul - Canção', 'Canal Qualquer')])).toBeNull();
  });
  it("prefers the performer's own channel to a publisher", () => {
    const publisher = upload('Coral Azul - Canção', 'Paulinas-COMEP', '11111111111');
    expect(chooseYoutube(credit, [publisher, upload('Canção', 'Coral Azul')])).toBe(watch);
  });
});

it("accepts song, album and performer on the performer's own channel only", () => {
  const title = 'Canção | CD Exemplo | Coral Azul';
  expect(chooseYoutube(credit, [upload(title, 'Coral Azul')])).toBe(watch);
  expect(chooseYoutube(credit, [upload(title, 'Paulinas-COMEP')])).toBeNull();
  expect(chooseYoutube(credit, [upload('Outra | Canção | Coral Azul', 'Coral Azul')])).toBeNull();
});
