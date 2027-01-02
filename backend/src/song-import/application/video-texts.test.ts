import { describe, expect, it } from 'vitest';
import type { VideoDescriptions } from './ports';
import { VideoTexts } from './video-texts';

const URL = 'https://www.youtube.com/watch?v=abcDEF12_-3';
const found = { title: 'Canção', channelTitle: 'Canal', description: 'LETRA E CIFRA' };

const videos = (overrides: Partial<VideoDescriptions> = {}): VideoDescriptions => ({
  available: () => true,
  describe: async (videoId) => (videoId === 'abcDEF12_-3' ? found : null),
  ...overrides,
});

describe('VideoTexts', () => {
  it('reads what the channel wrote about the video', async () => {
    expect(await new VideoTexts(videos()).read(URL)).toEqual(found);
  });

  it('refuses what is not the address of a YouTube video', async () => {
    await expect(new VideoTexts(videos()).read('https://example.com/a')).rejects.toMatchObject({
      kind: 'invalid',
      code: 'invalid-youtube-link',
    });
  });

  it('says the import is unavailable without a key on the server', async () => {
    const texts = new VideoTexts(videos({ available: () => false }));
    await expect(texts.read(URL)).rejects.toMatchObject({
      kind: 'conflict',
      code: 'video-import-unavailable',
    });
  });

  it('does not find a private or removed video', async () => {
    await expect(
      new VideoTexts(videos()).read('https://youtu.be/zzzzzzzzzzz'),
    ).rejects.toMatchObject({ kind: 'not-found', code: 'video-not-found' });
  });

  it.each([new Error('quota'), new Error('YouTube request failed: HTTP 500')])(
    'asks to try later when the service does not answer (%s)',
    async (failure) => {
      const texts = new VideoTexts(videos({ describe: () => Promise.reject(failure) }));
      await expect(texts.read(URL)).rejects.toMatchObject({
        kind: 'unavailable',
        code: 'video-service-busy',
      });
    },
  );
});
