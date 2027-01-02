import type { SongImportsApi } from '../ports';
import { requester, type Send } from './http';
import { oneOf, record, text } from './responses';
import { submissionBody } from './songs';

/** Exclusivo de quem modera ou administra: o servidor recusa os demais. */
export function createHttpSongImportsApi(send: Send): SongImportsApi {
  const ask = requester(send);
  return {
    import: ({ song, publish }) =>
      ask(
        '/song-imports',
        (value) => {
          const result = record(value);
          return {
            songId: text(result.songId),
            status: oneOf(['published', 'pending'], result.status),
          };
        },
        { method: 'POST', body: { song: submissionBody(song), publish } },
        201,
      ),
    videoText: (url) =>
      ask(
        '/song-imports/video-texts',
        (value) => {
          const video = record(value);
          return {
            title: text(video.title),
            channelTitle: text(video.channelTitle),
            description: text(video.description),
          };
        },
        { method: 'POST', body: { url } },
      ),
  };
}
