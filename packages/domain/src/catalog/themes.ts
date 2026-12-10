/**
 * Categorias de uma música. `mass` marca a música da missa, a única que tem momento e tempo
 * litúrgico; as demais servem sobretudo aos retiros e, ao contrário dos momentos da liturgia,
 * não dizem onde a música entra, e sim do que ela trata ou para que serve. A ordem é a que os
 * apps mostram.
 */
export const SONG_THEMES = [
  'mass',
  'animation',
  'adoration',
  'moments',
  'holy_spirit',
  'our_lady',
] as const;

export type SongTheme = (typeof SONG_THEMES)[number];

/**
 * Momento e tempo litúrgico só existem na música da missa: sem a categoria `mass`, saem das
 * marcas. As demais categorias ficam como estão.
 */
export function keepMassOnlyTags<
  Tags extends {
    readonly moments: readonly unknown[];
    readonly seasons: readonly unknown[];
    readonly themes: readonly SongTheme[];
  },
>(tags: Tags): Tags {
  return tags.themes.includes('mass') ? tags : { ...tags, moments: [], seasons: [] };
}
