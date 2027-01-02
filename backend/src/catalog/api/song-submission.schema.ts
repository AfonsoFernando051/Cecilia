import { parseChordPro, parseKey } from '@missa/chords';
import {
  LITURGICAL_MOMENTS,
  LITURGICAL_SEASONS,
  MAX_SONG_ARTISTS,
  SONG_GENRES,
  SONG_THEMES,
} from '@missa/domain';
import { z } from 'zod';
import { songLinksSchema } from './song-links.schema';
import { versionChoiceSchema } from './version-choice.schema';

const MAX_SHEET_LENGTH = 20_000;

const isReadableSheet = (source: string) =>
  source.trim().length > 0 &&
  !parseChordPro(source).diagnostics.some((diagnostic) => diagnostic.severity === 'error');

export const sheetFields = {
  chordPro: z.string().max(MAX_SHEET_LENGTH).refine(isReadableSheet, 'Invalid ChordPro'),
  originalKey: z
    .string()
    .max(8)
    .refine((key) => parseKey(key) !== null, 'Unknown key'),
  melody: z.strictObject({ lowest: z.number().int(), highest: z.number().int() }).optional(),
};
export const nameSchema = z.string().trim().min(1).max(200);
/** O envio de uma música nova (RF07), igual na contribuição e na importação em lote. */
export const songSubmissionSchema = z.strictObject({
  title: nameSchema,
  artists: z.array(nameSchema).min(1).max(MAX_SONG_ARTISTS),
  moments: z.array(z.enum(LITURGICAL_MOMENTS)).max(LITURGICAL_MOMENTS.length),
  seasons: z.array(z.enum(LITURGICAL_SEASONS)).max(LITURGICAL_SEASONS.length).optional(),
  themes: z.array(z.enum(SONG_THEMES)).max(SONG_THEMES.length).optional(),
  genres: z.array(z.enum(SONG_GENRES)).max(SONG_GENRES.length).optional(),
  links: songLinksSchema.optional(),
  versionOf: versionChoiceSchema.optional(),
  ...sheetFields,
});
