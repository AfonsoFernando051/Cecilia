import type { ServerResponse } from 'node:http';
import type { SetlistState } from '@missa/api-client';
import { parseKey } from '@missa/chords';
import {
  MAX_CAPO,
  LITURGICAL_MOMENTS,
  MAX_DRAFT_MOMENTS,
  MOMENT_TEMPLATE_TYPES,
  MOMENT_NAME_MAX_LENGTH,
  normalizeMomentName,
  NOTE_AUDIENCES,
  TEAM_NOTE_MAX,
} from '@missa/domain';
import type { User } from '@missa/domain';
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Res,
} from '@nestjs/common';
import { z } from 'zod';
import { CurrentUser } from '../../identity';
import { etagOf, Setlists } from '../application/setlists';

const MAX_ITEMS = 100;
const MAX_IDEMPOTENCY_KEY = 100;

const momentNameSchema = z
  .string()
  .transform(normalizeMomentName)
  .pipe(z.string().min(1).max(MOMENT_NAME_MAX_LENGTH));

const noteSchema = z.strictObject({
  audience: z.enum(NOTE_AUDIENCES),
  text: z.string().trim().min(1).max(TEAM_NOTE_MAX),
});
const itemSchema = z.strictObject({
  itemKey: z.string().min(1).max(64),
  songId: z.uuid(),
  songVersionId: z.uuid(),
  moment: z.enum(LITURGICAL_MOMENTS).nullable(),
  // Ausente em clientes anteriores ao retiro.
  momentName: momentNameSchema.nullable().default(null),
  capo: z.int().min(0).max(MAX_CAPO).optional(),
  // Ausente em clientes anteriores às anotações: as gravadas ficam (BR71).
  notes: z
    .array(noteSchema)
    .max(NOTE_AUDIENCES.length)
    .refine(
      (notes) => new Set(notes.map((note) => note.audience)).size === notes.length,
      'Duplicate note audiences',
    )
    .optional(),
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
  // Ausente em clientes anteriores aos momentos vazios (BR75).
  moments: z.array(momentNameSchema).max(MAX_DRAFT_MOMENTS).optional(),
  // Ausente em clientes anteriores ao ensaio com momentos; `null` o desfaz (BR76).
  momentsType: z.enum(MOMENT_TEMPLATE_TYPES).nullable().optional(),
});

@Controller('events/:eventId/setlist')
export class SetlistsController {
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
    @Body({ schema: draftSchema }) draft: z.infer<typeof draftSchema>,
    @Res({ passthrough: true }) response: ServerResponse,
  ) {
    return tagged(response, await this.setlists.saveDraft(user.id, eventId, ifMatch, draft));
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
