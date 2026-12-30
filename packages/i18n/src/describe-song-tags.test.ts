import { describe, expect, it } from 'vitest';
import { describeSongTags, songTagsNote } from './describe-song-tags';
import { ptBR } from './messages';

describe('describeSongTags', () => {
  it('names the moments, seasons and categories the song is marked for', () => {
    const tags = {
      moments: ['entrance', 'final'],
      seasons: ['advent'],
      themes: ['adoration', 'holy_spirit'],
      genres: [],
      celebrations: [],
    } as const;

    expect(describeSongTags(tags, ptBR)).toEqual({
      moments: 'Momentos indicados: Entrada, Final',
      seasons: 'Tempos litúrgicos indicados: Advento',
      themes: 'Categorias indicadas: Adoração, Espírito Santo',
      genres: null,
    });
  });

  it('says there is no moment, and that no season means any of them', () => {
    const tags = { moments: [], seasons: [], themes: [], genres: [], celebrations: [] };

    expect(describeSongTags(tags, ptBR)).toEqual({
      moments: 'Momentos indicados: nenhum',
      seasons: 'Tempos litúrgicos indicados: qualquer tempo',
      themes: 'Categorias indicadas: nenhuma',
      genres: null,
    });
  });
});

describe('the names of the categories', () => {
  it('are the ones the retreats use, in the order of the catalog', () => {
    expect(Object.values(ptBR.themes)).toEqual([
      'Missa',
      'Animação',
      'Adoração',
      'Momentos',
      'Espírito Santo',
      'Nossa Senhora',
      'Resenha/Fraternidade',
    ]);
  });
});

describe('songTagsNote', () => {
  it('puts all of them on one line', () => {
    const tags = {
      moments: ['final'],
      seasons: ['lent'],
      themes: ['our_lady'],
      genres: [],
      celebrations: [],
    } as const;

    expect(songTagsNote(tags, ptBR)).toBe(
      'Momentos indicados: Final · Tempos litúrgicos indicados: Quaresma · Categorias indicadas: Nossa Senhora',
    );
  });
});

describe('the genres of Resenha/Fraternidade (BR83)', () => {
  const fellowship = { moments: [], seasons: [], themes: ['fellowship'] } as const;

  it('are named only for a song of that category', () => {
    expect(describeSongTags({ ...fellowship, genres: ['rock', 'reggae'] }, ptBR).genres).toBe(
      'Gêneros indicados: Rock, Reggae',
    );
    expect(describeSongTags({ ...fellowship, genres: [] }, ptBR).genres).toBe(
      'Gêneros indicados: nenhum',
    );
    expect(
      describeSongTags({ ...fellowship, themes: ['mass'], genres: [] }, ptBR).genres,
    ).toBeNull();
  });

  it('go to the record of the moderation', () => {
    expect(songTagsNote({ ...fellowship, genres: ['sertanejo'] }, ptBR)).toMatch(
      /Resenha\/Fraternidade · Gêneros indicados: Sertanejo$/,
    );
  });
});
