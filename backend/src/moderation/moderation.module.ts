import type { User } from '@missa/domain';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Module,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { z } from 'zod';
import { CatalogModule } from '../catalog';
import { DatabaseModule } from '../database/database';
import { CurrentUser, IdentityModule, ModeratorsOnly } from '../identity';
import { Moderation } from './moderation';

const note = z.string().trim().min(1).max(1000);
const decisionSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('approve'),
    evidence: note,
    /** Confirmação de que cobre exibição, distribuição e uso offline (BR05). */
    coversUse: z.literal(true),
  }),
  z.strictObject({ kind: z.literal('reject'), reason: note }),
]);
const reasonSchema = z.strictObject({ reason: note });

@Controller('moderation')
@UseGuards(ModeratorsOnly)
class ModerationController {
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

@Module({
  imports: [DatabaseModule, IdentityModule, CatalogModule],
  controllers: [ModerationController],
  providers: [Moderation],
})
export class ModerationModule {}
