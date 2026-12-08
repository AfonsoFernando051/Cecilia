import type { MediaProvider, SongLinksError } from '@missa/domain';

export const providerOfLinkError: Readonly<Record<SongLinksError, MediaProvider>> = {
  'invalid-youtube-link': 'youtube',
  'invalid-spotify-link': 'spotify',
};
