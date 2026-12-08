import { ptBR } from '@missa/i18n';
import { describe, expect, it } from 'vitest';
import { describeSongTags } from './describe-song-tags';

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
