/**
 * Categorias de uma música. `mass` marca a música da missa, a única que tem momento e tempo
 * litúrgico; as demais servem sobretudo aos retiros e, ao contrário dos momentos da liturgia,
 * não dizem onde a música entra, e sim do que ela trata ou para que serve. A ordem é a que os
 * apps mostram.
 *
 * `fellowship` (Resenha/Fraternidade) é a música de fora da liturgia, como MPB, rock e pop, e
 * é exclusiva: a música que a tem não tem nenhuma outra categoria, momento nem tempo litúrgico
 * e, por isso, nunca aparece na busca por outra categoria (BR29).
 */
export const SONG_THEMES = [
  'mass',
  'animation',
  'adoration',
  'moments',
  'holy_spirit',
  'our_lady',
  'fellowship',
] as const;

export type SongTheme = (typeof SONG_THEMES)[number];

/**
 * Gêneros da música de Resenha/Fraternidade, a única que os tem (BR83), como o momento só existe
 * na da missa. A ordem é a que os apps mostram.
 */
export const SONG_GENRES = [
  'mpb',
  'rock',
  'pop',
  'sertanejo',
  'reggae',
  'samba',
  'forro',
  'axe',
  'rap',
] as const;

export type SongGenre = (typeof SONG_GENRES)[number];

type TagsWithThemes = {
  readonly moments: readonly unknown[];
  readonly seasons: readonly unknown[];
  readonly themes: readonly SongTheme[];
  readonly genres: readonly SongGenre[];
};

/**
 * As regras das marcas de uma música, aplicadas de uma só vez:
 * - com `fellowship`, ela fica só com essa categoria, sem momento nem tempo (BR29);
 * - momento e tempo litúrgico só existem na música da missa: sem `mass`, saem das marcas (BR23);
 * - gênero só existe com `fellowship`: sem ela, sai das marcas (BR83).
 * As demais categorias ficam como estão.
 */
export function normalizeSongTags<Tags extends TagsWithThemes>(tags: Tags): Tags {
  if (tags.themes.includes('fellowship')) {
    return { ...tags, moments: [], seasons: [], themes: ['fellowship'] };
  }
  const ungenred = { ...tags, genres: [] };
  return tags.themes.includes('mass') ? ungenred : { ...ungenred, moments: [], seasons: [] };
}

/**
 * Uma edição das marcas num formulário: a categoria que acabou de ser marcada vence. Marcar
 * `fellowship` desmarca as outras; marcar outra desmarca `fellowship`. O resto segue
 * `normalizeSongTags`.
 */
export function editSongTags<Tags extends TagsWithThemes>(
  current: Tags,
  change: Partial<Tags>,
): Tags {
  const next = { ...current, ...change };
  const fellowshipJustMarked =
    next.themes.includes('fellowship') && !current.themes.includes('fellowship');
  const themes = fellowshipJustMarked
    ? ['fellowship' as const]
    : next.themes.filter((theme) => theme !== 'fellowship' || next.themes.length === 1);
  return normalizeSongTags({ ...next, themes });
}
