import type { ServerResponse } from 'node:http';
import {
  RECURRENCE_COUNT_MAX,
  RECURRENCE_INTERVAL_MAX,
  RECURRING_EVENT_TYPES,
} from '@missa/domain';
import type { EventRecurrence, User } from '@missa/domain';
import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Res,
} from '@nestjs/common';
import { z } from 'zod';
import { CurrentUser } from '../../identity';
import { EventRecurrences, recurrenceEtag } from '../application/recurrences';
import { isTimeZone } from './time-zone';

const interval = z.number().int().min(1).max(RECURRENCE_INTERVAL_MAX);
// 0 é domingo e 6 é sábado; -1 é a última semana do mês.
const weekday = z.literal([0, 1, 2, 3, 4, 5, 6]);
const pattern = z.discriminatedUnion('frequency', [
  z.strictObject({ frequency: z.literal('daily'), interval }),
  z.strictObject({
    frequency: z.literal('weekly'),
    interval,
    weekdays: z.array(weekday).min(1).max(7),
  }),
  z.strictObject({
    frequency: z.literal('monthly-day'),
    interval,
    monthDay: z.number().int().min(1).max(31),
  }),
  z.strictObject({
    frequency: z.literal('monthly-weekday'),
    interval,
    monthWeek: z.literal([1, 2, 3, 4, -1]),
    weekday,
  }),
  z.strictObject({ frequency: z.literal('yearly'), interval }),
]);
const end = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('never') }),
  z.strictObject({ kind: z.literal('until'), until: z.iso.date() }),
  z.strictObject({
    kind: z.literal('count'),
    count: z.number().int().min(1).max(RECURRENCE_COUNT_MAX),
  }),
]);
const fields = {
  title: z.string().trim().min(1).max(120),
  location: z.string().trim().min(1).max(200),
  timezone: z.string().max(64).refine(isTimeZone, 'Invalid IANA time zone'),
  // HH:MM no fuso do local.
  startTime: z.iso.time({ precision: -1 }),
};
const createSchema = z.strictObject({
  type: z.enum(RECURRING_EVENT_TYPES),
  ...fields,
  rule: z.strictObject({ startsOn: z.iso.date(), pattern, end }),
});
const changeSchema = z.strictObject({ fromDate: z.iso.date(), ...fields, pattern, end });
const endSchema = z.strictObject({ fromDate: z.iso.date() });

/** Eventos que se repetem (BR42, BR43, ADR-043). */
@Controller()
export class RecurrencesController {
  constructor(@Inject(EventRecurrences) private readonly recurrences: EventRecurrences) {}

  @Get('ministries/:ministryId/recurrences')
  list(@CurrentUser() user: User, @Param('ministryId', ParseUUIDPipe) ministryId: string) {
    return this.recurrences.list(user.id, ministryId);
  }

  /** A resposta traz a primeira ocorrência, para o app abri-la. */
  @Post('ministries/:ministryId/recurrences')
  async create(
    @CurrentUser() user: User,
    @Param('ministryId', ParseUUIDPipe) ministryId: string,
    @Body({ schema: createSchema }) input: z.infer<typeof createSchema>,
    @Res({ passthrough: true }) response: ServerResponse,
  ) {
    const { recurrence, first } = await this.recurrences.create(user.id, { ...input, ministryId });
    return { recurrence: tagged(response, recurrence), firstOccurrence: first };
  }

  @Get('recurrences/:recurrenceId')
  async get(
    @CurrentUser() user: User,
    @Param('recurrenceId', ParseUUIDPipe) recurrenceId: string,
    @Res({ passthrough: true }) response: ServerResponse,
  ) {
    return tagged(response, await this.recurrences.get(user.id, recurrenceId));
  }

  /** "Esta e as seguintes": a resposta é a regra nova, que começa em `fromDate`. */
  @Post('recurrences/:recurrenceId/changes')
  @HttpCode(200)
  async change(
    @CurrentUser() user: User,
    @Param('recurrenceId', ParseUUIDPipe) recurrenceId: string,
    @Headers('if-match') ifMatch: string | undefined,
    @Body({ schema: changeSchema }) input: z.infer<typeof changeSchema>,
    @Res({ passthrough: true }) response: ServerResponse,
  ) {
    const { recurrence, released } = await this.recurrences.change(
      user.id,
      recurrenceId,
      ifMatch,
      input,
    );
    return { recurrence: tagged(response, recurrence), releasedCount: released };
  }

  @Post('recurrences/:recurrenceId/end')
  @HttpCode(200)
  async end(
    @CurrentUser() user: User,
    @Param('recurrenceId', ParseUUIDPipe) recurrenceId: string,
    @Headers('if-match') ifMatch: string | undefined,
    @Body({ schema: endSchema }) { fromDate }: z.infer<typeof endSchema>,
    @Res({ passthrough: true }) response: ServerResponse,
  ) {
    const { recurrence, released } = await this.recurrences.end(
      user.id,
      recurrenceId,
      ifMatch,
      fromDate,
    );
    return { recurrence: tagged(response, recurrence), releasedCount: released };
  }
}

function tagged(response: ServerResponse, recurrence: EventRecurrence): EventRecurrence {
  response.setHeader('ETag', recurrenceEtag(recurrence));
  return recurrence;
}
