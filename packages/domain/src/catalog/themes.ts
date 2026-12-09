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
