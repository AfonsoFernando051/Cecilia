import { z } from 'zod';
import type { SearchJournal } from './journal';
import {
  chooseYoutube,
  isChannelOf,
  performerOf,
  publisherChannels,
  titleKey,
  type Credit,
  type RecordingSearch,
  type Video,
} from './providers';

const channelList = z.array(z.object({ id: z.string(), title: z.string() }));
const profile = z.object({ subscribers: z.number(), music: z.boolean() });
/** Abaixo disto o canal com o nome do artista costuma ser de fã ou de outra pessoa. */
const MIN_SUBSCRIBERS = 1000;
/** Artista com menos músicas rende mais na busca por música; é também a prova de repertório. */
const MIN_SONGS = 3;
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
  const performers = [...total]
    .filter(([, songsByThem]) => songsByThem >= MIN_SONGS)
    .sort((a, b) => b[1] - a[1])
    .map(([performer]) => performer);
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

  /** `null` quando ainda não se sabe; sem público não vale, e sem rótulo precisa do repertório. */
  async function isOfficial(channelId: string, performer: string) {
    const credit = { title: channelId, artist: '' };
    const found = await journal.lookup(
      'youtube-profile',
      credit,
      api && (async () => [await api.profile(channelId)]),
    );
    if (found.state === 'pending') return null;
    const [channel] = z.array(profile).parse(found.candidates);
    if (!channel || channel.subscribers < MIN_SUBSCRIBERS) return false;
    if (channel.music) return true;
    const entries = uploads.get(channelId) ?? [];
    const theirs = songs.filter((song) => performerOf(song) === performer);
    const held = theirs.filter((song) => {
      const title = titleKey(song.title);
      const videos = entries.filter((e) => e.key.includes(title)).map((e) => e.video);
      return title && chooseYoutube(song, videos);
    });
    return new Set(held.map((song) => titleKey(song.title))).size >= MIN_SONGS;
  }

  /** Lista e confere os canais de nome igual; devolve se algum ficou valendo. */
  async function accept(candidates: unknown, name: string, performer: string | null) {
    const matching = channelList
      .parse(candidates)
      .filter((channel) => isChannelOf(name, channel.title));
    let accepted = false;
    for (const { id } of matching) {
      if (!(await list(id))) {
        pending++;
        continue;
      }
      // Os publicadores são nomeados um a um: não há homônimo a descartar.
      const official = performer ? await isOfficial(id, performer) : true;
      if (official === null) pending++;
      if (!official) continue;
      accepted = true;
      if (!performer) publishers.push(id);
      else channelsOf.set(performer, [...new Set([...(channelsOf.get(performer) ?? []), id])]);
    }
    return accepted;
  }

  /** O `@nome` e o `@nomeoficial` dispensam a busca quando levam ao canal do artista. */
  async function foundByHandle(performer: string) {
    const name = performer.replaceAll(' ', '');
    for (const handle of [name, name + 'oficial']) {
      const found = await journal.lookup(
        'youtube-handle',
        { title: handle, artist: '' },
        api && (() => api.channelByHandle(handle)),
      );
      if (found.state === 'searched' && (await accept(found.candidates, performer, performer)))
        return true;
    }
    return false;
  }

  for (const { query, performer } of lookupOrder(songs)) {
    const handled = performer !== null && (await foundByHandle(performer));
    // O que uma busca anterior já achou continua valendo; só a busca nova é dispensada.
    const found = await journal.lookup(
      'youtube-channel',
      { title: '', artist: query },
      api && !handled ? () => api.channels(query) : undefined,
    );
    if (found.state === 'searched') await accept(found.candidates, performer ?? query, performer);
    else if (!handled) pending++;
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
