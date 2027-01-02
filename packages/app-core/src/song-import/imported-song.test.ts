import { describe, expect, it } from 'vitest';
import { songFromFile, songFromText, songFromVideo } from './imported-song';

const url = 'https://youtu.be/abcDEF12_-3';
const video = (...lines: string[]) => ({
  title: 'Título do vídeo',
  channelTitle: 'Canal Exemplo',
  description: lines.join('\n'),
});

describe('songFromVideo', () => {
  it('fills title, composer before channel, key, sheet and link', () => {
    const song = songFromVideo(
      video('LETRA E CIFRA', 'Canção', '(Autor Exemplo)', 'Tom: G', '', 'G', 'Luz'),
      url,
    );

    expect(song?.draft).toMatchObject({
      title: 'Canção',
      artists: ['Autor Exemplo', 'Canal Exemplo'],
      originalKey: 'G',
      chordPro: '[G]Luz',
      youtube: url,
      themes: [],
      authorized: false,
    });
    expect(song?.notes).toEqual([]);
  });

  it('says when the key was deduced, which chords are outside and who is missing', () => {
    const song = songFromVideo(
      video('LETRA E CIFRA', 'Canção', '', 'C', 'Luz', 'Ab', 'Paz', 'G7', 'Mar', 'C', 'Sol'),
      url,
    );

    expect(song?.draft).toMatchObject({ artists: ['Canal Exemplo'], originalKey: 'C' });
    expect(song?.notes).toEqual([
      { kind: 'key-deduced', key: 'C', certain: true },
      { kind: 'outside-chords', chords: ['Ab'] },
      { kind: 'channel-only' },
    ]);
  });

  it('does not repeat a channel that is also the composer', () => {
    const song = songFromVideo(
      video('LETRA E CIFRA', 'Canção', '(canal exemplo)', '', 'G', 'Luz'),
      url,
    );
    expect(song?.draft.artists).toEqual(['canal exemplo']);
  });

  it('is null when the description has no sheet', () => {
    expect(songFromVideo(video('Inscreva-se'), url)).toBeNull();
  });
});

describe('songFromText', () => {
  it('reads a sheet copied from a site, with the chords above the lyric', () => {
    const song = songFromText('Canção\nAutor Exemplo\nTom: D\n\nD    A\nLuz  paz', 'sheet');
    expect(song?.draft).toMatchObject({
      title: 'Canção',
      artists: ['Autor Exemplo'],
      originalKey: 'D',
      chordPro: '[D]Luz [A]paz',
      youtube: '',
    });
  });

  it('reads ChordPro, with the capo and the other songs of the text as notes', () => {
    const song = songFromText(
      '{title: Uma}\n{key: G}\n{capo: 2}\n[G]Luz\n{new_song}\n{title: Duas}\n[C]Paz',
      'sheet',
    );
    expect(song?.draft).toMatchObject({ title: 'Uma', artists: [''], chordPro: '[G]Luz' });
    expect(song?.notes).toEqual([
      { kind: 'capo', fret: 2 },
      { kind: 'only-first', count: 2 },
    ]);
  });

  it('keeps a text without chords as lyric and says so', () => {
    const song = songFromText('Só letra', 'sheet');
    expect(song?.draft.chordPro).toBe('Só letra');
    expect(song?.notes).toEqual([{ kind: 'no-chords' }]);
  });

  it('reads a pasted description, which has neither channel nor link', () => {
    const song = songFromText('LETRA E CIFRA\nCanção\nTom: G\n\nG\nLuz', 'video');
    expect(song?.draft).toMatchObject({ title: 'Canção', artists: [''], youtube: '' });
  });

  it('is null when there is nothing to import', () => {
    expect(songFromText('  \n ', 'sheet')).toBeNull();
    expect(songFromText('sem cifra', 'video')).toBeNull();
  });
});

describe('songFromFile', () => {
  const file = { chordPro: '[D]Luz [A7]paz [D]mar', title: 'Canção', artist: 'A / B' };

  it('takes what the file says', () => {
    const song = songFromFile({ ...file, originalKey: 'Bm' });
    expect(song.draft).toMatchObject({
      title: 'Canção',
      artists: ['A', 'B'],
      originalKey: 'Bm',
    });
    expect(song.notes).toEqual([]);
  });

  it('deduces the key that the file does not say', () => {
    const song = songFromFile({ ...file, originalKey: null });
    expect(song.draft.originalKey).toBe('D');
    expect(song.notes).toMatchObject([{ kind: 'key-deduced', key: 'D' }]);
  });
});
