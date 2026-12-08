import { describe, expect, it } from 'vitest';
import { MEDIA_REFERENCE_MAX_LENGTH, parseMediaReference } from './media-reference';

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
