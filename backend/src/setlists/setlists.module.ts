import type { ServerResponse } from 'node:http';
import type { SetlistState } from '@missa/api-client';
import { parseKey } from '@missa/chords';
import { LITURGICAL_MOMENTS } from '@missa/domain';
import type { User } from '@missa/domain';
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Inject,
  Module,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Res,
} from '@nestjs/common';
import { z } from 'zod';
import { CatalogModule } from '../catalog';
import { DatabaseModule } from '../database/database';
import { EventsModule } from '../events';
import { CurrentUser } from '../identity';
import { MinistriesModule } from '../ministries';
import { etagOf, Setlists } from './setlists';

const MAX_ITEMS = 100;
const MAX_IDEMPOTENCY_KEY = 100;

const itemSchema = z.strictObject({
  itemKey: z.string().min(1).max(64),
  songId: z.uuid(),
  songVersionId: z.uuid(),
  moment: z.enum(LITURGICAL_MOMENTS).nullable(),
  eventKey: z
    .string()
    .max(8)
    .refine((key) => parseKey(key) !== null, 'Unknown key'),
});
const draftSchema = z.strictObject({
  items: z
    .array(itemSchema)
    .max(MAX_ITEMS)
    .refine(
      (items) => new Set(items.map((item) => item.itemKey)).size === items.length,
      'Duplicate item keys',
    ),
});

@Controller('events/:eventId/setlist')
class SetlistsController {
  constructor(@Inject(Setlists) private readonly setlists: Setlists) {}

  @Get()
  async state(
    @CurrentUser() user: User,
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Res({ passthrough: true }) response: ServerResponse,
  ) {
    return tagged(response, await this.setlists.state(user.id, eventId));
  }

  @Put('draft')
  async saveDraft(
    @CurrentUser() user: User,
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Headers('if-match') ifMatch: string | undefined,
    @Body({ schema: draftSchema }) { items }: z.infer<typeof draftSchema>,
    @Res({ passthrough: true }) response: ServerResponse,
  ) {
    return tagged(response, await this.setlists.saveDraft(user.id, eventId, ifMatch, items));
  }

  @Post('publish')
  @HttpCode(200)
  async publish(
    @CurrentUser() user: User,
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Res({ passthrough: true }) response: ServerResponse,
  ) {
    if (!idempotencyKey || idempotencyKey.length > MAX_IDEMPOTENCY_KEY) {
      throw new BadRequestException('idempotency-key-required');
    }
    return tagged(response, await this.setlists.publish(user.id, eventId, idempotencyKey));
  }
}

function tagged(response: ServerResponse, state: SetlistState): SetlistState {
  response.setHeader('ETag', etagOf(state.draftVersion));
  return state;
}

@Module({
  imports: [DatabaseModule, EventsModule, MinistriesModule, CatalogModule],
  controllers: [SetlistsController],
  providers: [Setlists],
  exports: [Setlists],
})
export class SetlistsModule {}
