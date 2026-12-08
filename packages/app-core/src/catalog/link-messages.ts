import type { MediaProvider, SongLinksError } from '@missa/domain';

export const linkFieldErrors: Readonly<Record<MediaProvider, string>> = {
  youtube: 'Use um link https de vídeo do YouTube.',
  spotify: 'Use um link https de faixa do Spotify.',
};

export const providerOfLinkError: Readonly<Record<SongLinksError, MediaProvider>> = {
  'invalid-youtube-link': 'youtube',
  'invalid-spotify-link': 'spotify',
};
