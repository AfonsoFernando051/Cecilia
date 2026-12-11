import { describe, expect, it } from 'vitest';
import { JournaledQueue } from './journaled-queue';
import type { LinkCandidates, MissingLinkSongs } from './ports';
import type { Credit, LinkProvider } from './recording-match';

const songs = ['a', 'b', 'c'].map((id) => ({ id, title: 'Canção ' + id, artist: 'Coral Azul' }));

class FakeMissing implements MissingLinkSongs {
  asked: unknown[] = [];
  async page(provider: LinkProvider, afterId: string | null, limit: number) {
    this.asked.push([provider, afterId, limit]);
    return songs.filter((it) => afterId === null || it.id > afterId).slice(0, limit);
  }
  async ids() {
    return songs.map((it) => it.id);
  }
}

const journalWith = (stored: Record<string, LinkCandidates>) => ({
  async answers(_provider: LinkProvider, ids: readonly string[]) {
    return new Map(ids.flatMap((id) => (stored[id] ? [[id, stored[id]] as const] : [])));
  },
});

describe('JournaledQueue', () => {
  it('pairs each song without a link with the answer stored for it, or null', async () => {
    const missing = new FakeMissing();
    const queue = new JournaledQueue(missing, journalWith({ b: [] }));

    const page = await queue.next('spotify', 'a', 5);

    expect(missing.asked).toEqual([['spotify', 'a', 5]]);
    expect(page.map((it: Credit & { candidates: unknown }) => [it.title, it.candidates])).toEqual([
      ['Canção b', []],
      ['Canção c', null],
    ]);
  });

  it('counts the songs without a link and how many were never searched', async () => {
    const queue = new JournaledQueue(new FakeMissing(), journalWith({ a: [], c: [] }));

    expect(await queue.count('youtube')).toEqual({ withoutLink: 3, unsearched: 1 });
  });
});
