import { describe, expect, it } from 'vitest';
import {
  canMatch,
  chooseSpotify,
  chooseYoutube,
  type SpotifyCandidate,
  type YoutubeCandidate,
} from './recording-match';

const credit = { title: 'Canção', artist: 'Coral Azul' };
const watch = 'https://www.youtube.com/watch?v=abcDEF12_-3';
const track: SpotifyCandidate = {
  name: 'CANCAO (Ao Vivo)',
  artists: ['Coral Azul'],
  url: 'https://open.spotify.com/track/1234567890123456789012',
};
const upload = (
  title: string,
  channelTitle: string,
  videoId = 'abcDEF12_-3',
): YoutubeCandidate => ({ videoId, title, channelTitle });
const video = upload('Coral Azul - Canção (feat. B)', 'Coral Azul - Topic');
const official = upload('Coral Azul - Canção (feat. B)', 'Coral Azul Oficial', '98765432109');
const officialWatch = 'https://www.youtube.com/watch?v=98765432109';

describe('recording identity', () => {
  it('requires title and performer and uses the Spotify track URL', () => {
    expect(chooseSpotify(credit, [track])).toBe(track.url);
    expect(chooseSpotify({ ...credit, artist: 'Compositor' }, [track])).toBeNull();
    expect(chooseSpotify(credit, [{ ...track, name: 'Outra canção' }])).toBeNull();
  });

  it('refuses a Spotify address that is not a track', () => {
    expect(
      chooseSpotify(credit, [
        { ...track, url: 'https://open.spotify.com/album/1234567890123456789012' },
      ]),
    ).toBeNull();
    expect(chooseSpotify(credit, [{ ...track, url: null }])).toBeNull();
  });

  it('prefers official channels and excludes lessons, karaoke and unrelated performers', () => {
    expect(chooseYoutube(credit, [video, official])).toBe(officialWatch);
    for (const title of [
      'Canção - Playback',
      'Videoaula Canção',
      'Canção (Karaokê)',
      'Canção (feat. B) - Playback',
    ])
      expect(chooseYoutube(credit, [{ ...video, title }])).toBeNull();
    expect(chooseYoutube({ ...credit, artist: 'Compositor' }, [video])).toBeNull();
  });

  it('rejects a video id that is not a YouTube id', () => {
    expect(chooseYoutube(credit, [{ ...video, videoId: 'curto' }])).toBeNull();
  });
});

it('reads YouTube titles and channel names written with HTML entities', () => {
  const escaped = upload('Luz &amp; Paz - Deus d&#39;Amor', 'Luz &amp; Paz');
  expect(chooseYoutube({ title: "Deus d'Amor", artist: 'Luz & Paz' }, [escaped])).toBe(watch);
});

it('rejects a partial coauthor credit and prefers an explicitly official channel', () => {
  expect(chooseSpotify({ ...credit, artist: 'Outro / Coral Azul' }, [track])).toBeNull();
  expect(chooseYoutube({ ...credit, artist: 'Outro / Coral Azul' }, [video])).toBeNull();
  const ordinary = { ...video, channelTitle: 'Coral Azul' };
  expect(chooseYoutube(credit, [ordinary, official])).toBe(officialWatch);
});

it('treats "Pe." as "Padre" and ignores the SCJ suffix in performer names', () => {
  const priest = { title: 'Canção', artist: 'Pe. Exemplo' };
  expect(chooseSpotify(priest, [{ ...track, artists: ['Padre Exemplo, SCJ'] }])).toBe(track.url);
  expect(chooseYoutube(priest, [upload('Padre Exemplo, scj - Canção', 'Padre Exemplo, scj')])).toBe(
    watch,
  );
});

describe('publisher channels', () => {
  it('accepts a known publisher only when the video title names the performer and the song', () => {
    expect(chooseYoutube(credit, [upload('Coral Azul - Canção', 'Paulinas-COMEP')])).toBe(watch);
    expect(chooseYoutube(credit, [upload('Coral Azul | Canção', 'Música Canção Nova')])).toBe(
      watch,
    );
    for (const title of ['Canção', 'Coral Verde - Canção', 'Coral Azul - Canção (Playback)'])
      expect(chooseYoutube(credit, [upload(title, 'Paulinas-COMEP')])).toBeNull();
    expect(chooseYoutube(credit, [upload('Coral Azul - Canção', 'Canal Qualquer')])).toBeNull();
  });

  it("prefers the performer's own channel to a publisher", () => {
    const publisher = upload('Coral Azul - Canção', 'Paulinas-COMEP', '11111111111');
    expect(chooseYoutube(credit, [publisher, upload('Canção', 'Coral Azul')])).toBe(watch);
  });
});

it("accepts song, album and performer on the performer's own channel only", () => {
  const title = 'Canção | CD Exemplo | Coral Azul';
  expect(chooseYoutube(credit, [upload(title, 'Coral Azul')])).toBe(watch);
  expect(chooseYoutube(credit, [upload(title, 'Paulinas-COMEP')])).toBeNull();
  expect(chooseYoutube(credit, [upload('Outra | Canção | Coral Azul', 'Coral Azul')])).toBeNull();
});

describe('which songs are worth a search', () => {
  it('skips credits that could never be accepted, so no quota is spent', () => {
    for (const artist of ['Autor desconhecido', 'Tradicional', 'Domínio público', ''])
      expect(canMatch('spotify', { title: 'Canção', artist })).toBe(false);
  });

  it('needs exactly one performer on YouTube but accepts several on Spotify', () => {
    const duo = { title: 'Canção', artist: 'Coral Azul / Coral Verde' };
    expect(canMatch('youtube', duo)).toBe(false);
    expect(canMatch('spotify', duo)).toBe(true);
    expect(canMatch('youtube', credit)).toBe(true);
  });
});
