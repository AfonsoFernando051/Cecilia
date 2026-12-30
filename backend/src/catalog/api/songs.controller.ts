import { parseChordPro, parseKey } from '@missa/chords';
import {
  LITURGICAL_MOMENTS,
  LITURGICAL_SEASONS,
  MAX_SONG_ARTISTS,
  SONG_GENRES,
  SONG_THEMES,
} from '@missa/domain';
import { songLinksSchema } from './song-links.schema';
import { songTagsSchema } from './song-tags.schema';
import type { User, Viewer } from '@missa/domain';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { z } from 'zod';
import { CurrentUser } from '../../identity';
import { Songs } from '../application/songs';
import { versionChoiceSchema } from './version-choice.schema';

const MAX_SHEET_LENGTH = 20_000;

const isReadableSheet = (source: string) =>
  source.trim().length > 0 &&
  !parseChordPro(source).diagnostics.some((diagnostic) => diagnostic.severity === 'error');

const sheetFields = {
  chordPro: z.string().max(MAX_SHEET_LENGTH).refine(isReadableSheet, 'Invalid ChordPro'),
  originalKey: z
    .string()
    .max(8)
    .refine((key) => parseKey(key) !== null, 'Unknown key'),
  melody: z.strictObject({ lowest: z.number().int(), highest: z.number().int() }).optional(),
};
const name = z.string().trim().min(1).max(200);
const submissionSchema = z.strictObject({
  title: name,
  artists: z.array(name).min(1).max(MAX_SONG_ARTISTS),
  moments: z.array(z.enum(LITURGICAL_MOMENTS)).max(LITURGICAL_MOMENTS.length),
  seasons: z.array(z.enum(LITURGICAL_SEASONS)).max(LITURGICAL_SEASONS.length).optional(),
  themes: z.array(z.enum(SONG_THEMES)).max(SONG_THEMES.length).optional(),
  genres: z.array(z.enum(SONG_GENRES)).max(SONG_GENRES.length).optional(),
  links: songLinksSchema.optional(),
  versionOf: versionChoiceSchema.optional(),
  ...sheetFields,
});
const proposalSchema = z.strictObject({
  links: songLinksSchema.optional(),
  artists: z.array(name).min(1).max(MAX_SONG_ARTISTS).optional(),
  tags: songTagsSchema.optional(),
  ...sheetFields,
});
const reportSchema = z.strictObject({ reason: z.string().trim().min(1).max(500) });
const searchSchema = z.strictObject({
  query: z.string().max(100).default(''),
  artistId: z.uuid().optional(),
  moment: z.enum(LITURGICAL_MOMENTS).optional(),
  season: z.enum(LITURGICAL_SEASONS).optional(),
  theme: z.enum(SONG_THEMES).optional(),
  genre: z.enum(SONG_GENRES).optional(),
  page: z.coerce.number().int().default(1),
  pageSize: z.coerce.number().int().default(20),
});

const viewerOf = (user: User): Viewer => ({ userId: user.id, isModerator: user.isModerator });

const artistSearchSchema = z.strictObject({
  query: z.string().max(100).default(''),
  page: z.coerce.number().int().default(1),
  pageSize: z.coerce.number().int().default(20),
});

@Controller('artists')
export class ArtistsController {
  constructor(@Inject(Songs) private readonly songs: Songs) {}

  @Get()
  search(@Query({ schema: artistSearchSchema }) input: z.infer<typeof artistSearchSchema>) {
    return this.songs.artists(input);
  }

  @Get(':artistId')
  artist(@Param('artistId', ParseUUIDPipe) artistId: string) {
    return this.songs.artist(artistId);
  }
}

@Controller('songs')
export class SongsController {
  constructor(@Inject(Songs) private readonly songs: Songs) {}

  @Get()
  search(
    @CurrentUser() user: User,
    @Query({ schema: searchSchema }) input: z.infer<typeof searchSchema>,
  ) {
    return this.songs.search(viewerOf(user), input);
  }

  @Post('submissions')
  submit(
    @CurrentUser() user: User,
    @Body({ schema: submissionSchema }) input: z.infer<typeof submissionSchema>,
  ) {
    return this.songs.submit(viewerOf(user), input);
  }

  @Get(':songId')
  detail(@CurrentUser() user: User, @Param('songId', ParseUUIDPipe) songId: string) {
    return this.songs.detail(viewerOf(user), songId);
  }

  @Get(':songId/versions/:versionId')
  version(
    @CurrentUser() user: User,
    @Param('songId', ParseUUIDPipe) songId: string,
    @Param('versionId', ParseUUIDPipe) versionId: string,
  ) {
    return this.songs.version(viewerOf(user), songId, versionId);
  }

  @Post(':songId/versions')
  propose(
    @CurrentUser() user: User,
    @Param('songId', ParseUUIDPipe) songId: string,
    @Body({ schema: proposalSchema }) input: z.infer<typeof proposalSchema>,
  ) {
    return this.songs.propose(viewerOf(user), songId, input);
  }

  @Post(':songId/reports')
  @HttpCode(204)
  async report(
    @CurrentUser() user: User,
    @Param('songId', ParseUUIDPipe) songId: string,
    @Body({ schema: reportSchema }) { reason }: z.infer<typeof reportSchema>,
  ) {
    await this.songs.report(viewerOf(user), songId, reason);
  }
}
