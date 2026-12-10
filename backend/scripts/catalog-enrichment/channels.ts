import { z } from 'zod';
import type { SearchJournal } from './journal';
import {
  isChannelOf,
  performerOf,
  publisherChannels,
  titleKey,
  type Credit,
  type RecordingSearch,
  type Video,
} from './providers';

const channelList = z.array(z.object({ id: z.string(), title: z.string() }));
interface Listed {
  readonly key: string;
  readonly video: Video;
}

/** Publicadores primeiro; depois quem tem mais músicas, porque cada busca de canal é cara. */
function lookupOrder(songs: readonly Credit[]) {
  const total = new Map<string, number>();
  for (const song of songs) {
    const performer = performerOf(song);
    if (performer) total.set(performer, (total.get(performer) ?? 0) + 1);
  }
  const performers = [...total].sort((a, b) => b[1] - a[1]).map(([performer]) => performer);
  return [
    ...publisherChannels.map((name) => ({ query: name, performer: null })),
    ...performers.map((performer) => ({ query: performer, performer })),
  ];
}

/**
 * Lista os vídeos dos canais de cada intérprete: uma busca por artista no lugar de uma por
 * música. Sem `api`, só lê o que o diário já guarda.
 */
export async function collectUploads(
  songs: readonly Credit[],
  journal: SearchJournal,
  api?: RecordingSearch,
) {
  const uploads = new Map<string, Listed[]>();
  const channelsOf = new Map<string, string[]>();
  const publishers: string[] = [];
  let pending = 0;

  async function list(channelId: string) {
    if (uploads.has(channelId)) return true;
    const credit = { title: channelId, artist: '' };
    const found = await journal.lookup(
      'youtube-uploads',
      credit,
      api && (() => api.uploads(channelId)),
    );
    if (found.state === 'pending') return false;
    const videos = found.candidates as Video[];
    uploads.set(
      channelId,
      videos.map((video) => ({ key: titleKey(video.snippet.title), video })),
    );
    return true;
  }

  for (const { query, performer } of lookupOrder(songs)) {
    const found = await journal.lookup(
      'youtube-channel',
      { title: '', artist: query },
      api && (() => api.channels(query)),
    );
    if (found.state === 'pending') {
      pending++;
      continue;
    }
    const matching = channelList
      .parse(found.candidates)
      .filter((channel) => isChannelOf(performer ?? query, channel.title));
    for (const { id } of matching) {
      if (!(await list(id))) pending++;
      else if (performer) channelsOf.set(performer, [...(channelsOf.get(performer) ?? []), id]);
      else publishers.push(id);
    }
  }

  const listed = (song: Credit) => channelsOf.get(performerOf(song) ?? '') ?? [];
  return {
    /** Só os vídeos cujo título contém o da música; a regra de correspondência decide depois. */
    videosFor(song: Credit): Video[] {
      const title = titleKey(song.title);
      if (!performerOf(song) || !title) return [];
      return [...listed(song), ...publishers].flatMap((id) =>
        (uploads.get(id) ?? [])
          .filter((entry) => entry.key.includes(title))
          .map((entry) => entry.video),
      );
    },
    hasChannel: (song: Credit) => listed(song).some((id) => (uploads.get(id)?.length ?? 0) > 0),
    pending,
    channels: uploads.size,
    videos: [...uploads.values()].reduce((sum, entries) => sum + entries.length, 0),
  };
}
