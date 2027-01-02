import { describe, expect, it } from 'vitest';
import { formatKey } from '../key';
import { readVideoSheet } from './read-video-sheet';

const video = (...lines: string[]) => ({
  title: 'Canção do Vídeo | Canal Exemplo',
  description: lines.join('\n'),
});

describe('readVideoSheet', () => {
  it('reads title, composer and sheet after the marker, and stops at the channel notes', () => {
    const sheet = readVideoSheet(
      video(
        'Inscreva-se no canal!',
        '🎵 LETRA E CIFRA',
        '',
        'ENTRADA',
        'Canção Fictícia',
        '(Autor Exemplo)',
        'Tom: G',
        '',
        'G',
        'Luz do dia',
        '',
        '=====',
        'Apoie: https://example.com',
      ),
    );

    expect(sheet).toMatchObject({
      title: 'Canção Fictícia',
      artist: 'Autor Exemplo',
      chordPro: '[G]Luz do dia',
      chordCount: 1,
      capo: null,
    });
    expect(sheet?.key && formatKey(sheet.key)).toBe('G');
  });

  it('takes a psalm by its name and the author of the melody', () => {
    const sheet = readVideoSheet(
      video('LETRA + CIFRA', 'SALMO 999', 'Melodia: Autor Exemplo', '', 'Am', 'Luz'),
    );
    expect(sheet).toMatchObject({ title: 'SALMO 999', artist: 'Autor Exemplo', key: null });
  });

  it('keeps the lyric and the label right above the first chords', () => {
    const sheet = readVideoSheet(
      video('LETRA E CIFRA', 'Canção Fictícia', '', 'Refrão:', 'Sem acorde aqui', 'G', 'Luz'),
    );
    expect(sheet?.title).toBe('Canção Fictícia');
    expect(sheet?.chordPro).toBe(
      '{start_of_chorus: Refrão}\nSem acorde aqui\n[G]Luz\n{end_of_chorus}',
    );
  });

  it('tells the fret of the capo', () => {
    const sheet = readVideoSheet(
      video('LETRA E CIFRA', 'Canção Fictícia', 'Capotraste na 2ª casa', '', 'G', 'Luz'),
    );
    expect(sheet).toMatchObject({ title: 'Canção Fictícia', capo: 2 });
  });

  it('without the marker, uses the title of the video and the first block with chords', () => {
    const sheet = readVideoSheet(video('Um vídeo do canal', '', 'G', 'Luz', '', '#musica'));
    expect(sheet).toMatchObject({
      title: 'Canção do Vídeo | Canal Exemplo',
      artist: null,
      chordPro: '[G]Luz',
    });
  });

  it('ignores invisible characters that YouTube descriptions carry', () => {
    const sheet = readVideoSheet(video('LETRA E CIFRA', 'Canção', '', '\u200bG\u00a0', 'Luz'));
    expect(sheet?.chordPro).toBe('[G]Luz');
  });

  it('is null without chords or with chords but no lyric', () => {
    expect(readVideoSheet(video('LETRA E CIFRA', 'PDF: https://example.com'))).toBeNull();
    expect(readVideoSheet(video('LETRA E CIFRA', 'Canção', '', 'G D', 'Em C'))).toBeNull();
  });
});
