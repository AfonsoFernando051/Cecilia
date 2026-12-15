import { LITURGICAL_MOMENTS, LITURGICAL_SEASONS, SONG_THEMES } from '@missa/domain';
import { z } from 'zod';

/** Só a forma; ordem, repetições e as regras das categorias são do domínio (BR23, BR29). */
export const songTagsSchema = z.strictObject({
  moments: z.array(z.enum(LITURGICAL_MOMENTS)).max(LITURGICAL_MOMENTS.length),
  seasons: z.array(z.enum(LITURGICAL_SEASONS)).max(LITURGICAL_SEASONS.length),
  themes: z.array(z.enum(SONG_THEMES)).max(SONG_THEMES.length),
});
