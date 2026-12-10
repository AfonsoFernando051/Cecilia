import { z } from 'zod';
import type { SearchJournal } from './journal';
import { chooseYoutube, type Credit, type RecordingSearch, type Video } from './providers';

const details = z.object({ seconds: z.number(), available: z.boolean() });
/** Menos que isto é trecho ou Short; mais que isto, álbum inteiro ou transmissão. */
const SHORTEST_SECONDS = 60;
const LONGEST_SECONDS = 15 * 60;

/**
 * Entre os vídeos que casam com a música, os que tocam no Brasil e têm duração de música.
 * `unchecked` avisa que algum ficou sem conferência e pode ser o que falta.
 */
export async function playableVideos(
  song: Credit,
  videos: Video[],
  journal: SearchJournal,
  api: RecordingSearch,
) {
  const playable: Video[] = [];
  let unchecked = false;
  for (const video of videos.filter((candidate) => chooseYoutube(song, [candidate]))) {
    const id = video.id.videoId;
    const found = await journal.lookup(
      'youtube-video',
      { title: id, artist: '' },
      api.available('youtube') ? async () => [await api.video(id)] : undefined,
    );
    if (found.state === 'pending') {
      // Sem credencial não há como conferir; a duração fica por conta da revisão.
      if (api.available('youtube')) unchecked = true;
      else playable.push(video);
      continue;
    }
    const [info] = z.array(details).parse(found.candidates);
    if (info?.available && info.seconds >= SHORTEST_SECONDS && info.seconds <= LONGEST_SECONDS)
      playable.push(video);
  }
  return { playable, unchecked };
}
