import { describe, expect, it } from 'vitest';
import { describeSongTags, songTagsNote } from './describe-song-tags';
import { ptBR } from './messages';

describe('describeSongTags', () => {
  it('names the moments and seasons the song is marked for', () => {
    const tags = { moments: ['entrance', 'final'], seasons: ['advent'], celebrations: [] } as const;

    expect(describeSongTags(tags, ptBR)).toEqual({
      moments: 'Momentos indicados: Entrada, Final',
      seasons: 'Tempos litúrgicos indicados: Advento',
    });
  });

  it('says there is no moment, and that no season means any of them', () => {
    const tags = { moments: [], seasons: [], celebrations: [] };

    expect(describeSongTags(tags, ptBR)).toEqual({
      moments: 'Momentos indicados: nenhum',
      seasons: 'Tempos litúrgicos indicados: qualquer tempo',
    });
  });
});

describe('songTagsNote', () => {
  it('puts both on one line', () => {
    const tags = { moments: ['final'], seasons: ['lent'], celebrations: [] } as const;

    expect(songTagsNote(tags, ptBR)).toBe(
      'Momentos indicados: Final · Tempos litúrgicos indicados: Quaresma',
    );
  });
});
