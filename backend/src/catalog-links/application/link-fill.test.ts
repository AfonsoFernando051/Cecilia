import { beforeEach, describe, expect, it } from 'vitest';
import { FixedClock, refusalOf, SequentialIds } from '../../kernel/application/fakes';
import { LinkFill, type LinkFillDependencies } from './link-fill';
import type {
  LinkCandidates,
  LinkFillQueue,
  LinkFillRequest,
  LinkFillRequests,
  LinkSearch,
  QueueItem,
  RoundScheduler,
  SearchJournal,
  SongLinkFiller,
} from './ports';
import { SearchPaused } from './ports';
import type { LinkProvider, SpotifyCandidate, YoutubeCandidate } from './recording-match';

const ADMIN = 'admin-1';
const NOON = new Date('2026-12-11T20:00:00.000Z'); // 12:00 no Pacífico
const WATCH = 'https://www.youtube.com/watch?v=abcDEF12_-3';
const TRACK_URL = 'https://open.spotify.com/track/1234567890123456789012';

const song = (id: string, over: Partial<QueueItem> = {}): QueueItem => ({
  id,
  title: 'Canção ' + id,
  artist: 'Coral Azul',
  candidates: null,
  ...over,
});
const video = (title: string): YoutubeCandidate => ({
  videoId: 'abcDEF12_-3',
  title,
  channelTitle: 'Coral Azul Oficial',
});
const track = (title: string): SpotifyCandidate => ({
  name: title,
  artists: ['Coral Azul'],
  url: TRACK_URL,
});

class FakeQueue implements LinkFillQueue {
  readonly songs: Record<LinkProvider, QueueItem[]> = { youtube: [], spotify: [] };
  async next(provider: LinkProvider, afterId: string | null, limit: number) {
    return this.songs[provider].filter((it) => afterId === null || it.id > afterId).slice(0, limit);
  }
  async count(provider: LinkProvider) {
    const all = this.songs[provider];
    return { withoutLink: all.length, unsearched: all.filter((it) => !it.candidates).length };
  }
  /** Quem já foi gravado deixa de estar sem link. */
  filled(provider: LinkProvider, id: string) {
    this.songs[provider] = this.songs[provider].filter((it) => it.id !== id);
  }
  remember(provider: LinkProvider, id: string, candidates: LinkCandidates) {
    for (const it of this.songs[provider]) if (it.id === id) it.candidates = candidates;
  }
}

class FakeJournal implements SearchJournal {
  readonly entries: { provider: LinkProvider; songId: string; at: Date }[] = [];
  constructor(private readonly queue: FakeQueue) {}
  async record(provider: LinkProvider, songId: string, candidates: LinkCandidates, at: Date) {
    this.entries.push({ provider, songId, at });
    this.queue.remember(provider, songId, candidates);
  }
  async answers() {
    return new Map<string, LinkCandidates>();
  }
  async searchesSince(provider: LinkProvider, since: Date) {
    return this.entries.filter((it) => it.provider === provider && it.at >= since).length;
  }
}

class FakeRequests implements LinkFillRequests {
  readonly all: LinkFillRequest[] = [];
  async open() {
    return this.all.find((it) => it.state === 'open') ?? null;
  }
  async latest() {
    return this.all.at(-1) ?? null;
  }
  async create(request: LinkFillRequest) {
    this.all.push(request);
  }
  async save(request: LinkFillRequest) {
    this.all[this.all.findIndex((it) => it.id === request.id)] = request;
  }
}

class FakeSearch implements LinkSearch {
  keys: Record<LinkProvider, boolean> = { youtube: true, spotify: true };
  youtubeResults = new Map<string, YoutubeCandidate[]>();
  spotifyResults = new Map<string, SpotifyCandidate[]>();
  failures = new Map<string, Error>();
  searches: string[] = [];
  video = { seconds: 200, available: true };
  available(provider: LinkProvider) {
    return this.keys[provider];
  }
  async youtube({ title }: { title: string }) {
    return this.run('youtube:' + title, this.youtubeResults.get(title) ?? []);
  }
  async spotify({ title }: { title: string }) {
    return this.run('spotify:' + title, this.spotifyResults.get(title) ?? []);
  }
  async videoInfo() {
    return this.video;
  }
  private run<Item>(key: string, found: Item[]) {
    this.searches.push(key);
    const failure = this.failures.get(key);
    if (failure) throw failure;
    return found;
  }
}

class FakeFiller implements SongLinkFiller {
  readonly written: { actorId: string; songId: string; provider: LinkProvider; url: string }[] = [];
  alreadySet = new Set<string>();
  constructor(private readonly queue: FakeQueue) {}
  async fill(actorId: string, songId: string, provider: LinkProvider, url: string) {
    if (this.alreadySet.has(songId)) return false;
    this.written.push({ actorId, songId, provider, url });
    this.queue.filled(provider, songId);
    return true;
  }
}

class FakeRounds implements RoundScheduler {
  requested = 0;
  soon() {
    this.requested += 1;
  }
}

function setup() {
  const queue = new FakeQueue();
  const search = new FakeSearch();
  const filler = new FakeFiller(queue);
  const requests = new FakeRequests();
  const journal = new FakeJournal(queue);
  const clock = new FixedClock(NOON);
  const rounds = new FakeRounds();
  const dependencies: LinkFillDependencies = {
    queue,
    journal,
    search,
    filler,
    requests,
    clock,
    ids: new SequentialIds('req'),
    rounds,
  };
  return {
    fill: new LinkFill(dependencies),
    queue,
    search,
    filler,
    requests,
    journal,
    clock,
    rounds,
  };
}

describe('asking for the fill', () => {
  it('is refused when neither service has its keys configured', async () => {
    const { fill, search } = setup();
    search.keys = { youtube: false, spotify: false };
    expect(await refusalOf(fill.request(ADMIN))).toEqual({
      kind: 'conflict',
      code: 'link-fill-unavailable',
    });
  });

  it('opens one request signed by the administrator and reuses it when asked again', async () => {
    const { fill, requests } = setup();
    const first = await fill.request(ADMIN);
    const again = await fill.request('admin-2');
    expect(requests.all).toHaveLength(1);
    expect(first.request).toMatchObject({ requestedBy: ADMIN, state: 'open' });
    expect(again.request?.id).toBe(first.request?.id);
  });

  it('asks for a round right away when it opens a request, but not when one was open', async () => {
    const { fill, rounds } = setup();
    await fill.request(ADMIN);
    expect(rounds.requested).toBe(1);
    await fill.request('admin-2');
    expect(rounds.requested).toBe(1);
  });

  it('does not ask for a round when it refuses the request', async () => {
    const { fill, rounds, search } = setup();
    search.keys = { youtube: false, spotify: false };
    await refusalOf(fill.request(ADMIN));
    expect(rounds.requested).toBe(0);
  });

  it('reports what is left and which services are available', async () => {
    const { fill, queue, search } = setup();
    search.keys.spotify = false;
    queue.songs.youtube = [song('a'), song('b', { candidates: [] })];
    expect(await fill.status()).toMatchObject({
      available: { youtube: true, spotify: false },
      request: null,
      remaining: { youtube: { withoutLink: 2, unsearched: 1 } },
    });
  });
});

describe('a round', () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(async () => {
    ctx = setup();
    await ctx.fill.request(ADMIN);
  });

  it('does nothing without an open request', async () => {
    const empty = setup();
    empty.queue.songs.youtube = [song('a')];
    await empty.fill.runRound();
    expect(empty.search.searches).toEqual([]);
  });

  it('writes the link of a recording that matches, as the requester, and counts it', async () => {
    const { fill, queue, search, filler, requests } = ctx;
    queue.songs.youtube = [song('a')];
    search.youtubeResults.set('Canção a', [video('Coral Azul - Canção a')]);
    await fill.runRound();
    expect(filler.written).toEqual([
      { actorId: ADMIN, songId: 'a', provider: 'youtube', url: WATCH },
    ]);
    expect(requests.all[0]?.filled).toEqual({ youtube: 1, spotify: 0 });
  });

  it('fills Spotify the same way', async () => {
    const { fill, queue, search, filler } = ctx;
    queue.songs.spotify = [song('s')];
    search.spotifyResults.set('Canção s', [track('Canção s')]);
    await fill.runRound();
    expect(filler.written).toEqual([
      { actorId: ADMIN, songId: 's', provider: 'spotify', url: TRACK_URL },
    ]);
  });

  it('remembers an empty answer and never searches that song again', async () => {
    const { fill, queue, search } = ctx;
    queue.songs.youtube = [song('a')];
    await fill.runRound();
    await fill.runRound();
    expect(search.searches).toEqual(['youtube:Canção a']);
  });

  it('reuses stored candidates without spending a search', async () => {
    const { fill, queue, search, filler } = ctx;
    queue.songs.youtube = [song('a', { candidates: [video('Coral Azul - Canção a')] })];
    await fill.runRound();
    expect(search.searches).toEqual([]);
    expect(filler.written).toHaveLength(1);
  });

  it('does not search credits that could never be accepted', async () => {
    const { fill, queue, search } = ctx;
    queue.songs.youtube = [song('a', { artist: 'Tradicional' }), song('b', { artist: 'A / B' })];
    await fill.runRound();
    expect(search.searches).toEqual([]);
  });

  it.each([
    ['unavailable', { seconds: 200, available: false }],
    ['too short', { seconds: 59, available: true }],
    ['too long', { seconds: 15 * 60 + 1, available: true }],
  ])('rejects a video that is %s', async (_case, info) => {
    const { fill, queue, search, filler } = ctx;
    search.video = info;
    queue.songs.youtube = [song('a', { candidates: [video('Coral Azul - Canção a')] })];
    await fill.runRound();
    expect(filler.written).toEqual([]);
  });

  it.each([60, 15 * 60])('accepts a video of %s seconds', async (seconds) => {
    const { fill, queue, search, filler } = ctx;
    search.video = { seconds, available: true };
    queue.songs.youtube = [song('a', { candidates: [video('Coral Azul - Canção a')] })];
    await fill.runRound();
    expect(filler.written).toHaveLength(1);
  });

  it('does not count a link someone else filled in the meantime', async () => {
    const { fill, queue, filler, requests } = ctx;
    queue.songs.youtube = [song('a', { candidates: [video('Coral Azul - Canção a')] })];
    filler.alreadySet.add('a');
    await fill.runRound();
    expect(requests.all[0]?.filled.youtube).toBe(0);
  });

  it('counts a failed search, keeps going and searches that song again next time', async () => {
    const { fill, queue, search, requests } = ctx;
    queue.songs.youtube = [song('a'), song('b')];
    search.failures.set('youtube:Canção a', new Error('boom'));
    await fill.runRound();
    expect(search.searches).toEqual(['youtube:Canção a', 'youtube:Canção b']);
    expect(requests.all[0]?.failed).toBe(1);
    search.failures.clear();
    await fill.runRound();
    expect(search.searches.filter((it) => it === 'youtube:Canção a')).toHaveLength(2);
  });

  it('stops YouTube at 100 searches a day and resumes on the next Pacific day', async () => {
    const { fill, queue, search, clock, requests } = ctx;
    queue.songs.youtube = Array.from({ length: 130 }, (_, i) => song(String(i).padStart(3, '0')));
    await fill.runRound();
    expect(search.searches).toHaveLength(100);
    expect(requests.all[0]?.state).toBe('open');
    await fill.runRound();
    expect(search.searches).toHaveLength(100);
    // 08:00 UTC ainda é o dia anterior no Pacífico; 09:00 UTC (01:00) já é o seguinte.
    clock.instant = new Date('2026-12-12T09:00:00.000Z');
    await fill.runRound();
    expect(search.searches).toHaveLength(130);
    expect(requests.all[0]?.state).toBe('completed');
  });

  it('pauses only the service that asked to wait, until the time it gave', async () => {
    const { fill, queue, search, clock, requests } = ctx;
    queue.songs.youtube = [song('y')];
    queue.songs.spotify = [song('a'), song('b')];
    search.failures.set('spotify:Canção a', new SearchPaused('rate', 3600));
    await fill.runRound();
    expect(search.searches).toEqual(['youtube:Canção y', 'spotify:Canção a']);
    expect(requests.all[0]?.pausedUntil.spotify).toEqual(new Date(NOON.getTime() + 3600_000));
    expect(requests.all[0]?.state).toBe('open');

    search.failures.clear();
    clock.instant = new Date(NOON.getTime() + 1800_000);
    await fill.runRound();
    expect(search.searches.filter((it) => it.startsWith('spotify:'))).toHaveLength(1);

    clock.instant = new Date(NOON.getTime() + 3601_000);
    await fill.runRound();
    expect(search.searches.filter((it) => it.startsWith('spotify:'))).toHaveLength(3);
    expect(requests.all[0]?.state).toBe('completed');
  });

  describe('when the round says it should run again', () => {
    it('gives the moment the paused service can be tried again', async () => {
      const { fill, queue, search } = ctx;
      queue.songs.spotify = [song('a')];
      search.failures.set('spotify:Canção a', new SearchPaused('rate', 90));

      expect(await fill.runRound()).toEqual(new Date(NOON.getTime() + 90_000));
    });

    it('gives the earliest one when both services are paused', async () => {
      const { fill, queue, search } = ctx;
      queue.songs.youtube = [song('y')];
      queue.songs.spotify = [song('s')];
      search.failures.set('youtube:Canção y', new SearchPaused('rate', 600));
      search.failures.set('spotify:Canção s', new SearchPaused('rate', 60));

      expect(await fill.runRound()).toEqual(new Date(NOON.getTime() + 60_000));
    });

    it('still gives the wait of a service that was skipped because it is paused', async () => {
      const { fill, queue, search, clock } = ctx;
      queue.songs.spotify = [song('a')];
      search.failures.set('spotify:Canção a', new SearchPaused('rate', 3600));
      await fill.runRound();

      clock.instant = new Date(NOON.getTime() + 1800_000);
      expect(await fill.runRound()).toEqual(new Date(NOON.getTime() + 3600_000));
    });

    it('gives nothing when no service is waiting', async () => {
      const { fill, queue } = ctx;
      queue.songs.youtube = [song('a', { candidates: [] })];

      expect(await fill.runRound()).toBeNull();
    });

    it('gives nothing once the request is completed, even if a wait is on record', async () => {
      const { fill, queue, search, clock } = ctx;
      queue.songs.spotify = [song('a')];
      search.failures.set('spotify:Canção a', new SearchPaused('rate', 3600));
      await fill.runRound();
      search.failures.clear();
      clock.instant = new Date(NOON.getTime() + 3601_000);

      expect(await fill.runRound()).toBeNull();
    });

    it('gives nothing for a request that completes, whatever wait an unusable service still carries', async () => {
      const { fill, queue, search, clock } = ctx;
      queue.songs.spotify = [song('a')];
      search.failures.set('spotify:Canção a', new SearchPaused('rate', 3600));
      await fill.runRound();
      search.keys.spotify = false;
      clock.instant = new Date(NOON.getTime() + 60_000);

      expect(await fill.runRound()).toBeNull();
      expect(ctx.requests.all[0]?.state).toBe('completed');
    });

    it('gives nothing when there is no open request', async () => {
      expect(await ctx.fill.runRound()).toBeNull();
    });
  });

  it('ignores a service without keys and still completes', async () => {
    const { fill, queue, search, requests } = ctx;
    search.keys.spotify = false;
    queue.songs.spotify = [song('s')];
    await fill.runRound();
    expect(search.searches).toEqual([]);
    expect(requests.all[0]?.state).toBe('completed');
  });

  it('completes the request once every song has been looked at', async () => {
    const { fill, queue, requests } = ctx;
    queue.songs.youtube = [song('a', { candidates: [] })];
    await fill.runRound();
    expect(requests.all[0]).toMatchObject({ state: 'completed', completedAt: NOON });
    expect((await fill.status()).request?.state).toBe('completed');
  });

  it('lets a new request start after the previous one completed', async () => {
    const { fill, requests } = ctx;
    await fill.runRound();
    await fill.request('admin-2');
    expect(requests.all.map((it) => it.requestedBy)).toEqual([ADMIN, 'admin-2']);
  });
});
