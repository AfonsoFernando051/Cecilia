import {
  ROSTER_FUNCTION_NAME_MAX,
  ROSTER_FUNCTIONS,
  ROSTER_FUNCTIONS_MAX,
  ROSTER_REASON_MAX,
  type User,
} from '@missa/domain';
import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Inject,
  Param,
  ParseUUIDPipe,
  Put,
} from '@nestjs/common';
import { z } from 'zod';
import { CurrentUser } from '../../identity';
import { Rosters } from '../application/rosters';

const functionsSchema = z.strictObject({
  functions: z.array(z.enum(ROSTER_FUNCTIONS)).max(ROSTER_FUNCTIONS.length),
  customFunctions: z
    .array(z.string().trim().min(1).max(ROSTER_FUNCTION_NAME_MAX))
    .max(ROSTER_FUNCTIONS_MAX),
});
const answerSchema = z.strictObject({
  answer: z.enum(['going', 'not_going']),
  reason: z.string().max(ROSTER_REASON_MAX).optional(),
});

/** A escala de músicos (BR59, ADR-054). O motivo de quem não vai nunca fica em cache. */
@Controller()
export class RostersController {
  constructor(@Inject(Rosters) private readonly rosters: Rosters) {}

  /** O que ainda espera a resposta da própria pessoa, em todos os ministérios. */
  @Get('me/roster-invitations')
  @Header('Cache-Control', 'no-store')
  pending(@CurrentUser() user: User) {
    return this.rosters.pendingOf(user.id);
  }

  @Get('events/:eventId/roster')
  @Header('Cache-Control', 'no-store')
  get(@CurrentUser() user: User, @Param('eventId', ParseUUIDPipe) eventId: string) {
    return this.rosters.of(user.id, eventId);
  }

  @Put('events/:eventId/roster/:userId')
  @Header('Cache-Control', 'no-store')
  assign(
    @CurrentUser() user: User,
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Param('userId', ParseUUIDPipe) memberId: string,
    @Body({ schema: functionsSchema }) functions: z.infer<typeof functionsSchema>,
  ) {
    return this.rosters.assign(user.id, eventId, memberId, functions);
  }

  @Delete('events/:eventId/roster/:userId')
  @Header('Cache-Control', 'no-store')
  remove(
    @CurrentUser() user: User,
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Param('userId', ParseUUIDPipe) memberId: string,
  ) {
    return this.rosters.remove(user.id, eventId, memberId);
  }

  @Put('events/:eventId/roster-answer')
  @Header('Cache-Control', 'no-store')
  answer(
    @CurrentUser() user: User,
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Body({ schema: answerSchema }) { answer, reason }: z.infer<typeof answerSchema>,
  ) {
    return this.rosters.answer(user.id, eventId, {
      answer,
      ...(reason === undefined ? {} : { reason }),
    });
  }
}
