/**
 * Categorias de uma música para além da missa, que servem sobretudo aos retiros: ao contrário
 * dos momentos da liturgia, não dizem onde a música entra, e sim do que ela trata ou para que
 * serve. A ordem é a que os apps mostram.
 */
export const SONG_THEMES = [
  'animation',
  'adoration',
  'moments',
  'holy_spirit',
  'our_lady',
] as const;

export type SongTheme = (typeof SONG_THEMES)[number];
