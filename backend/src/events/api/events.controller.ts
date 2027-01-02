import type { ServerResponse } from 'node:http';
import { EVENT_DATES_MAX, EVENT_TYPES } from '@missa/domain';
import type { MinistryEvent, User } from '@missa/domain';
import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import { z } from 'zod';
import { CurrentUser } from '../../identity';
import { etagOf, Events } from '../application/events';
import { isTimeZone } from './time-zone';

const eventDate = {
  startsAt: z.iso.datetime({ offset: true }),
  // Ausente em clientes anteriores ao retiro.
  endDate: z.iso.date().nullable().default(null),
  // HH:MM no fuso do local.
  endTime: z.iso.time({ precision: -1 }).nullable().default(null),
};
const eventFields = {
  title: z.string().trim().min(1).max(120),
  ...eventDate,
  timezone: z.string().max(64).refine(isTimeZone, 'Invalid IANA time zone'),
  location: z.string().trim().min(1).max(200),
};
const eventDateSchema = z.strictObject(eventDate);
const createEventSchema = z.strictObject({
  type: z.enum(EVENT_TYPES),
  ...eventFields,
  // Ausente em clientes anteriores às várias datas; a primeira é a do próprio evento.
  otherDates: z
    .array(eventDateSchema)
    .max(EVENT_DATES_MAX - 1)
    .default([]),
});
/** Sem o tipo: ele define a estrutura do repertório e só muda ao transformar um ensaio (BR77). */
const updateEventSchema = z.strictObject(eventFields);
const transferSchema = z.strictObject({ ministryId: z.uuid() });
const locationSearchSchema = z.strictObject({ search: z.string().max(200).default('') });

@Controller()
export class EventsController {
  constructor(@Inject(Events) private readonly events: Events) {}

  @Get('ministries/:ministryId/locations')
  locations(
    @CurrentUser() user: User,
    @Param('ministryId', ParseUUIDPipe) ministryId: string,
    @Query({ schema: locationSearchSchema }) { search }: z.infer<typeof locationSearchSchema>,
  ) {
    return this.events.locations(user.id, ministryId, search);
  }

  @Get('ministries/:ministryId/events')
  list(@CurrentUser() user: User, @Param('ministryId', ParseUUIDPipe) ministryId: string) {
    return this.events.list(user.id, ministryId);
  }

  @Post('ministries/:ministryId/events')
  async create(
    @CurrentUser() user: User,
    @Param('ministryId', ParseUUIDPipe) ministryId: string,
    @Body({ schema: createEventSchema }) input: z.infer<typeof createEventSchema>,
    @Res({ passthrough: true }) response: ServerResponse,
  ) {
    const { otherDates, ...event } = input;
    return tagged(
      response,
      await this.events.create(user.id, { ...event, ministryId }, otherDates),
    );
  }

  /** Mais uma data do mesmo evento; a resposta é a data nova. */
  @Post('events/:eventId/dates')
  async addDate(
    @CurrentUser() user: User,
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Body({ schema: eventDateSchema }) input: z.infer<typeof eventDateSchema>,
    @Res({ passthrough: true }) response: ServerResponse,
  ) {
    return tagged(response, await this.events.addDate(user.id, eventId, input));
  }

  @Get('events/:eventId')
  async get(
    @CurrentUser() user: User,
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Res({ passthrough: true }) response: ServerResponse,
  ) {
    // Também para quem foi convidado a tocar neste evento (BR62).
    return tagged(response, (await this.events.open(user.id, eventId)).event);
  }

  @Patch('events/:eventId')
  async update(
    @CurrentUser() user: User,
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Headers('if-match') ifMatch: string | undefined,
    @Body({ schema: updateEventSchema }) input: z.infer<typeof updateEventSchema>,
    @Res({ passthrough: true }) response: ServerResponse,
  ) {
    return tagged(response, await this.events.update(user.id, eventId, ifMatch, input));
  }

  /** O ensaio vira o evento que ele prepara; o servidor decide o tipo (BR77). */
  @Post('events/:eventId/conversion')
  @HttpCode(200)
  async convertRehearsal(
    @CurrentUser() user: User,
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Headers('if-match') ifMatch: string | undefined,
    @Body({ schema: updateEventSchema }) input: z.infer<typeof updateEventSchema>,
    @Res({ passthrough: true }) response: ServerResponse,
  ) {
    return tagged(response, await this.events.convertRehearsal(user.id, eventId, ifMatch, input));
  }

  @Post('events/:eventId/transfer')
  @HttpCode(200)
  async transfer(
    @CurrentUser() user: User,
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Headers('if-match') ifMatch: string | undefined,
    @Body({ schema: transferSchema }) input: z.infer<typeof transferSchema>,
    @Res({ passthrough: true }) response: ServerResponse,
  ) {
    return tagged(
      response,
      await this.events.transfer(user.id, eventId, ifMatch, input.ministryId),
    );
  }

  @Post('events/:eventId/finish')
  @HttpCode(200)
  async finish(
    @CurrentUser() user: User,
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Res({ passthrough: true }) response: ServerResponse,
  ) {
    return tagged(response, await this.events.finish(user.id, eventId));
  }

  @Post('events/:eventId/cancel')
  @HttpCode(200)
  async cancel(
    @CurrentUser() user: User,
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Res({ passthrough: true }) response: ServerResponse,
  ) {
    return tagged(response, await this.events.cancel(user.id, eventId));
  }
}

function tagged(response: ServerResponse, event: MinistryEvent): MinistryEvent {
  response.setHeader('ETag', etagOf(event));
  return event;
}
