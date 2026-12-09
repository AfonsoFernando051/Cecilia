import { LITURGICAL_MOMENTS, LITURGICAL_SEASONS, SONG_THEMES } from '@missa/domain';
import type { User } from '@missa/domain';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { z } from 'zod';
import { songLinksSchema } from '../../catalog';
import { CurrentUser, ModeratorsOnly } from '../../identity';
import { Moderation } from '../application/moderation';

const note = z.string().trim().min(1).max(1000);
/** A forma é conferida aqui; as regras (território, validade, exibição), no domínio. */
const rightsSchema = z.strictObject({
  grantor: note,
  evidence: note,
  attribution: note,
  territory: z.array(z.string().max(5)).min(1).max(300),
  expiresOn: z.string().max(10).nullable(),
  uses: z.strictObject({
    display: z.boolean(),
    transposition: z.boolean(),
    offline: z.boolean(),
    pdfExport: z.boolean(),
  }),
});
const decisionSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('approve'), rights: rightsSchema }),
  z.strictObject({ kind: z.literal('reject'), reason: note }),
]);
const reasonSchema = z.strictObject({ reason: note });
const tagsSchema = z.strictObject({
  moments: z.array(z.enum(LITURGICAL_MOMENTS)).max(LITURGICAL_MOMENTS.length),
  seasons: z.array(z.enum(LITURGICAL_SEASONS)).max(LITURGICAL_SEASONS.length),
  themes: z.array(z.enum(SONG_THEMES)).max(SONG_THEMES.length),
});

@Controller('moderation')
@UseGuards(ModeratorsOnly)
export class ModerationController {
  constructor(@Inject(Moderation) private readonly moderation: Moderation) {}

  @Get('queue')
  queue() {
    return this.moderation.queue();
  }

  @Get('songs/:songId')
  describeCase(@CurrentUser() user: User, @Param('songId', ParseUUIDPipe) songId: string) {
    return this.moderation.describeCase(user, songId);
  }

  @Post('submissions/:versionId/decision')
  @HttpCode(204)
  async decide(
    @CurrentUser() user: User,
    @Param('versionId', ParseUUIDPipe) versionId: string,
    @Body({ schema: decisionSchema }) decision: z.infer<typeof decisionSchema>,
  ) {
    await this.moderation.review(user, versionId, decision);
  }

  @Put('songs/:songId/links')
  @HttpCode(204)
  async setLinks(
    @CurrentUser() user: User,
    @Param('songId', ParseUUIDPipe) songId: string,
    @Body({ schema: songLinksSchema }) links: z.infer<typeof songLinksSchema>,
  ) {
    await this.moderation.setSongLinks(user, songId, links);
  }

  @Put('songs/:songId/tags')
  @HttpCode(204)
  async setTags(
    @CurrentUser() user: User,
    @Param('songId', ParseUUIDPipe) songId: string,
    @Body({ schema: tagsSchema }) tags: z.infer<typeof tagsSchema>,
  ) {
    await this.moderation.setSongTags(user, songId, tags);
  }

  @Post('songs/:songId/take-down')
  @HttpCode(204)
  async takeDown(
    @CurrentUser() user: User,
    @Param('songId', ParseUUIDPipe) songId: string,
    @Body({ schema: reasonSchema }) { reason }: z.infer<typeof reasonSchema>,
  ) {
    await this.moderation.takeDown(user, songId, reason);
  }

  @Post('songs/:songId/dismiss-reports')
  @HttpCode(204)
  async dismissReports(
    @CurrentUser() user: User,
    @Param('songId', ParseUUIDPipe) songId: string,
    @Body({ schema: reasonSchema }) { reason }: z.infer<typeof reasonSchema>,
  ) {
    await this.moderation.dismissReports(user, songId, reason);
  }
}
