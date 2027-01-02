import { describe, expect, it } from 'vitest';
import {
  availableLinks,
  checkSongLinks,
  MEDIA_REFERENCE_MAX_LENGTH,
  NO_LINKS,
  parseMediaReference,
  youtubeVideoId,
} from './media-links';

/** Identificadores fictícios no formato de cada serviço. */
const VIDEO = 'abcDEF12_-3';
const TRACK = '0123456789abcdefABCDEF';

describe('parseMediaReference', () => {
  it.each([
    `https://www.youtube.com/watch?v=${VIDEO}`,
    `https://youtube.com/watch?v=${VIDEO}&t=42s`,
    `https://m.youtube.com/watch?app=desktop&v=${VIDEO}`,
    `https://music.youtube.com/watch?v=${VIDEO}&si=xyz`,
    `https://youtu.be/${VIDEO}`,
    `https://youtu.be/${VIDEO}?si=xyz&t=10`,
    `https://www.youtube.com/shorts/${VIDEO}`,
    `https://www.youtube.com/live/${VIDEO}?feature=share`,
    `HTTPS://WWW.YOUTUBE.COM/watch?v=${VIDEO}`,
  ])('recognizes the YouTube video %s', (url) => {
    expect(parseMediaReference(url)).toEqual({ provider: 'youtube', url });
  });

  it.each([
    `https://open.spotify.com/track/${TRACK}`,
    `https://open.spotify.com/track/${TRACK}?si=abc123`,
    `https://open.spotify.com/intl-pt/track/${TRACK}`,
  ])('recognizes the Spotify track %s', (url) => {
    expect(parseMediaReference(url)).toEqual({ provider: 'spotify', url });
  });

  it('ignores spaces pasted around the link', () => {
    const url = `https://youtu.be/${VIDEO}`;

    expect(parseMediaReference(`  ${url}\n`)).toEqual({ provider: 'youtube', url });
  });

  it.each([
    '',
    'não é um link',
    `http://www.youtube.com/watch?v=${VIDEO}`,
    `youtube.com/watch?v=${VIDEO}`,
    `javascript:alert(1)//youtu.be/${VIDEO}`,
    `https://youtube.com.example.test/watch?v=${VIDEO}`,
    `https://example.test/watch?v=${VIDEO}`,
    `https://example.test/https://youtu.be/${VIDEO}`,
    `https://youtu.be@example.test/${VIDEO}`,
    `https://user@youtu.be/${VIDEO}`,
    `https://youtu.be:8443/${VIDEO}`,
    `https://example.test\\@youtu.be/${VIDEO}`,
    `https://youtu.be/${VIDEO} extra`,
    'https://www.youtube.com/watch',
    'https://www.youtube.com/watch?v=curto',
    `https://www.youtube.com/watch?v=${VIDEO}x`,
    `https://www.youtube.com/watch#v=${VIDEO}`,
    'https://www.youtube.com/playlist?list=PL123',
    'https://www.youtube.com/@canal',
    `https://youtu.be/${VIDEO}/outro`,
    `https://open.spotify.com/album/${TRACK}`,
    `https://open.spotify.com/playlist/${TRACK}`,
    `https://spotify.com/track/${TRACK}`,
    `https://open.spotify.com/track/${TRACK.slice(1)}`,
    'https://spotify.link/AbCdEf',
  ])('refuses %j', (url) => {
    expect(parseMediaReference(url)).toBeNull();
  });

  it('refuses a link longer than what is kept', () => {
    const url = `https://youtu.be/${VIDEO}?si=${'a'.repeat(MEDIA_REFERENCE_MAX_LENGTH)}`;

    expect(parseMediaReference(url)).toBeNull();
  });
});

const YOUTUBE = `https://youtu.be/${VIDEO}`;
const SPOTIFY = `https://open.spotify.com/track/${TRACK}`;

describe('checkSongLinks', () => {
  it('keeps one link of each service, without the spaces around', () => {
    expect(checkSongLinks({ youtube: ` ${YOUTUBE} `, spotify: SPOTIFY })).toEqual({
      ok: true,
      value: { youtube: YOUTUBE, spotify: SPOTIFY },
    });
  });

  it.each([undefined, {}, { youtube: null, spotify: '  ' }])('reads %j as no link', (links) => {
    expect(checkSongLinks(links)).toEqual({ ok: true, value: NO_LINKS });
  });

  it.each([
    [{ youtube: SPOTIFY }, 'invalid-youtube-link'],
    [{ youtube: 'https://example.test/video' }, 'invalid-youtube-link'],
    [{ spotify: YOUTUBE }, 'invalid-spotify-link'],
  ])('refuses %j in the field of the other service', (links, error) => {
    expect(checkSongLinks(links)).toEqual({ ok: false, error });
  });
});

describe('availableLinks', () => {
  it('lists the services the song can be heard on, YouTube first', () => {
    expect(availableLinks({ youtube: YOUTUBE, spotify: SPOTIFY })).toEqual([
      { provider: 'youtube', url: YOUTUBE },
      { provider: 'spotify', url: SPOTIFY },
    ]);
  });

  it('ignores what is absent or no longer accepted', () => {
    expect(availableLinks(undefined)).toEqual([]);
    expect(availableLinks({ youtube: 'https://example.test', spotify: SPOTIFY })).toEqual([
      { provider: 'spotify', url: SPOTIFY },
    ]);
  });
});

describe('youtubeVideoId', () => {
  it.each([
    'https://www.youtube.com/watch?v=abcDEF12_-3',
    'https://www.youtube.com/watch?list=PL1&v=abcDEF12_-3&t=10',
    'https://youtu.be/abcDEF12_-3?si=x',
    'https://youtube.com/shorts/abcDEF12_-3',
  ])('finds the video in %s', (url) => {
    expect(youtubeVideoId(url)).toBe('abcDEF12_-3');
  });

  it.each(['https://www.youtube.com/@canal', 'https://example.com/watch?v=abcDEF12_-3', ''])(
    'finds none in "%s"',
    (url) => {
      expect(youtubeVideoId(url)).toBeNull();
    },
  );
});
