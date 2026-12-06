import type { ServerResponse } from 'node:http';
import type { MinistryEvent, User } from '@missa/domain';
import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Inject,
  Module,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import { z } from 'zod';
import { DatabaseModule } from '../database/database';
import { CurrentUser } from '../identity';
import { MinistriesModule } from '../ministries';
import { etagOf, Events } from './events';

/** Nome IANA (Área/Local) reconhecido pelo ambiente; deslocamentos fixos não servem. */
function isTimeZone(value: string): boolean {
  if (value !== 'UTC' && !/^[A-Za-z_]+(\/[A-Za-z0-9_+-]+)+$/.test(value)) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

const eventFields = {
  title: z.string().trim().min(1).max(120),
  startsAt: z.iso.datetime({ offset: true }),
  timezone: z.string().max(64).refine(isTimeZone, 'Invalid IANA time zone'),
  location: z.string().trim().min(1).max(200),
};
const createEventSchema = z.strictObject({ type: z.enum(['mass', 'rehearsal']), ...eventFields });
/** O tipo não muda: ele define a estrutura do repertório. */
const updateEventSchema = z.strictObject(eventFields);
const locationSearchSchema = z.strictObject({ search: z.string().max(200).default('') });

@Controller()
class EventsController {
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
    return tagged(response, await this.events.create(user.id, { ...input, ministryId }));
  }

  @Get('events/:eventId')
  async get(
    @CurrentUser() user: User,
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Res({ passthrough: true }) response: ServerResponse,
  ) {
    return tagged(response, await this.events.get(user.id, eventId));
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

@Module({
  imports: [DatabaseModule, MinistriesModule],
  controllers: [EventsController],
  providers: [Events],
  exports: [Events],
})
export class EventsModule {}
