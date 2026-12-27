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
import { songLinksSchema, songTagsSchema, versionChoiceSchema } from '../../catalog';
import { CurrentUser, ModeratorsOnly } from '../../identity';
import { Moderation } from '../application/moderation';

const note = z.string().trim().min(1).max(1000);
const decisionSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('approve') }),
  z.strictObject({ kind: z.literal('reject'), reason: note }),
]);
const versionOfSchema = z.strictObject({ versionOf: versionChoiceSchema.nullable() });
const reasonSchema = z.strictObject({ reason: note });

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
    @Body({ schema: songTagsSchema }) tags: z.infer<typeof songTagsSchema>,
  ) {
    await this.moderation.setSongTags(user, songId, tags);
  }

  @Put('songs/:songId/version-of')
  @HttpCode(204)
  async setVersionOf(
    @CurrentUser() user: User,
    @Param('songId', ParseUUIDPipe) songId: string,
    @Body({ schema: versionOfSchema }) { versionOf }: z.infer<typeof versionOfSchema>,
  ) {
    await this.moderation.setVersionOf(user, songId, versionOf);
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
