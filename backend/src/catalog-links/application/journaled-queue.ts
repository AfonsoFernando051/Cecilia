import type { LinkFillQueue, MissingLinkSongs, QueueItem, SearchJournal } from './ports';
import type { LinkProvider } from './recording-match';

/** Junta as músicas sem link, que são do catálogo, às respostas guardadas no diário. */
export class JournaledQueue implements LinkFillQueue {
  constructor(
    private readonly songs: MissingLinkSongs,
    private readonly journal: Pick<SearchJournal, 'answers'>,
  ) {}

  async next(provider: LinkProvider, afterId: string | null, limit: number): Promise<QueueItem[]> {
    const page = await this.songs.page(provider, afterId, limit);
    const answers = await this.journal.answers(
      provider,
      page.map(({ id }) => id),
    );
    return page.map((song) => ({ ...song, candidates: answers.get(song.id) ?? null }));
  }

  async count(provider: LinkProvider) {
    const ids = await this.songs.ids(provider);
    const answers = await this.journal.answers(provider, ids);
    return { withoutLink: ids.length, unsearched: ids.length - answers.size };
  }
}
