import { ApplicationError } from '../../kernel/application/errors';
import type { Clock } from '../../kernel/application/clock';
import type { Ids } from '../../kernel/application/ports';
import {
  SearchPaused,
  type LinkCandidates,
  type LinkFillQueue,
  type LinkFillRequest,
  type LinkFillRequests,
  type LinkSearch,
  type QueueItem,
  type RoundScheduler,
  type SearchJournal,
  type SongLinkFiller,
} from './ports';
import {
  canMatch,
  chooseSpotify,
  chooseYoutube,
  type LinkProvider,
  type SpotifyCandidate,
  type YoutubeCandidate,
} from './recording-match';

export interface LinkFillDependencies {
  readonly queue: LinkFillQueue;
  readonly journal: SearchJournal;
  readonly search: LinkSearch;
  readonly filler: SongLinkFiller;
  readonly requests: LinkFillRequests;
  readonly clock: Clock;
  readonly ids: Ids;
  readonly rounds: RoundScheduler;
}

const PROVIDERS: readonly LinkProvider[] = ['youtube', 'spotify'];
const PAGE_SIZE = 50;
/** O YouTube cobra 100 unidades por busca e dá 10.000 por dia: reservamos 100 buscas. */
const DAILY_SEARCHES: Readonly<Partial<Record<LinkProvider, number>>> = { youtube: 100 };
/** Menos que isto é trecho ou Short; mais que isto, álbum inteiro ou transmissão. */
const SHORTEST_SECONDS = 60;
const LONGEST_SECONDS = 15 * 60;
const DAY_MS = 24 * 60 * 60 * 1000;

/** A cota do YouTube volta à meia-noite no Pacífico. */
export function startOfPacificDay(now: Date): Date {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Los_Angeles',
    hourCycle: 'h23',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(now);
  const at = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  const elapsed = ((at('hour') * 60 + at('minute')) * 60 + at('second')) * 1000;
  return new Date(now.getTime() - elapsed - now.getMilliseconds());
}

type Outcome = 'finished' | 'stopped';

/**
 * Preenchimento dos links do YouTube e do Spotify pedido pelo administrador (ADR-032, BR25).
 * Cada rodada retoma o pedido aberto até onde a cota e o ritmo dos serviços deixam.
 */
export class LinkFill {
  constructor(private readonly deps: LinkFillDependencies) {}

  /** Abre o pedido, ou devolve o que já está aberto, sem duplicar buscas. */
  async request(adminId: string) {
    const { requests, search, clock, ids, rounds } = this.deps;
    if (!PROVIDERS.some((provider) => search.available(provider))) {
      throw new ApplicationError('conflict', 'link-fill-unavailable');
    }
    if (!(await requests.open())) {
      await requests.create({
        id: ids.next(),
        requestedBy: adminId,
        requestedAt: clock.now(),
        state: 'open',
        filled: { youtube: 0, spotify: 0 },
        failed: 0,
        pausedUntil: { youtube: null, spotify: null },
        completedAt: null,
      });
      rounds.soon();
    }
    return this.status();
  }

  async status() {
    const { requests, queue, search } = this.deps;
    const [youtube, spotify] = await Promise.all(PROVIDERS.map((it) => queue.count(it)));
    return {
      available: {
        youtube: search.available('youtube'),
        spotify: search.available('spotify'),
      },
      request: await requests.latest(),
      remaining: { youtube, spotify },
    };
  }

  /**
   * Uma rodada sobre o pedido aberto. Devolve quando o primeiro serviço em espera pode ser
   * tentado de novo, para quem agenda acordar nessa hora; `null` se nada espera.
   */
  async runRound(): Promise<Date | null> {
    const request = await this.deps.requests.open();
    if (!request) return null;
    const outcomes: Outcome[] = [];
    for (const provider of PROVIDERS) {
      if (!this.deps.search.available(provider)) continue;
      const pausedUntil = request.pausedUntil[provider];
      if (pausedUntil && pausedUntil > this.deps.clock.now()) {
        outcomes.push('stopped');
        continue;
      }
      request.pausedUntil[provider] = null;
      outcomes.push(await this.fillProvider(provider, request));
      await this.deps.requests.save(request);
    }
    if (outcomes.every((outcome) => outcome === 'finished')) {
      request.state = 'completed';
      request.completedAt = this.deps.clock.now();
      await this.deps.requests.save(request);
      return null;
    }
    return earliest(PROVIDERS.map((provider) => request.pausedUntil[provider]));
  }

  private async fillProvider(provider: LinkProvider, request: LinkFillRequest): Promise<Outcome> {
    const { queue, journal, clock } = this.deps;
    const limit = DAILY_SEARCHES[provider];
    let budget =
      limit === undefined
        ? Infinity
        : limit - (await journal.searchesSince(provider, startOfPacificDay(clock.now())));
    let outcome: Outcome = 'finished';
    let cursor: string | null = null;
    for (;;) {
      const page = await queue.next(provider, cursor, PAGE_SIZE);
      if (page.length === 0) return outcome;
      for (const item of page) {
        cursor = item.id;
        if (!canMatch(provider, item)) continue;
        try {
          let candidates = item.candidates;
          if (!candidates) {
            if (budget <= 0) return 'stopped';
            budget -= 1;
            candidates = await this.searchOnce(provider, item);
          }
          const url = await this.choose(provider, item, candidates);
          if (url && (await this.deps.filler.fill(request.requestedBy, item.id, provider, url))) {
            request.filled[provider] += 1;
          }
        } catch (error) {
          if (error instanceof SearchPaused) {
            request.pausedUntil[provider] = this.resumeAt(error);
            return 'stopped';
          }
          // Só o fato: a causa pode citar a música ou a chave. A próxima rodada tenta de novo.
          request.failed += 1;
          outcome = 'stopped';
        }
      }
    }
  }

  private async searchOnce(provider: LinkProvider, item: QueueItem): Promise<LinkCandidates> {
    const { search, journal, clock } = this.deps;
    const found = provider === 'youtube' ? await search.youtube(item) : await search.spotify(item);
    await journal.record(provider, item.id, found, clock.now());
    return found;
  }

  private async choose(provider: LinkProvider, item: QueueItem, candidates: LinkCandidates) {
    if (provider === 'spotify') return chooseSpotify(item, candidates as SpotifyCandidate[]);
    const matching = (candidates as YoutubeCandidate[]).filter((it) => chooseYoutube(item, [it]));
    const playable: YoutubeCandidate[] = [];
    for (const candidate of matching) {
      const info = await this.deps.search.videoInfo(candidate.videoId);
      if (info.available && info.seconds >= SHORTEST_SECONDS && info.seconds <= LONGEST_SECONDS) {
        playable.push(candidate);
      }
    }
    return chooseYoutube(item, playable);
  }

  private resumeAt({ reason, seconds }: SearchPaused): Date {
    const now = this.deps.clock.now();
    return reason === 'quota'
      ? new Date(startOfPacificDay(now).getTime() + DAY_MS)
      : new Date(now.getTime() + seconds * 1000);
  }
}

function earliest(moments: readonly (Date | null)[]): Date | null {
  const times = moments.flatMap((moment) => (moment ? [moment.getTime()] : []));
  return times.length === 0 ? null : new Date(Math.min(...times));
}
