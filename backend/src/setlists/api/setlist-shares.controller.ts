import type { User } from '@missa/domain';
import {
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { CurrentUser } from '../../identity';
import { SetlistShares } from '../application/setlist-shares';

/** Links do repertório publicado de um evento (BR39, ADR-040). */
@Controller('events/:eventId/setlist/share')
export class SetlistSharesController {
  constructor(@Inject(SetlistShares) private readonly shares: SetlistShares) {}

  @Get()
  status(@CurrentUser() user: User, @Param('eventId', ParseUUIDPipe) eventId: string) {
    return this.shares.status(user.id, eventId);
  }

  /** O código só aparece nesta resposta: nenhum cache pode guardá-la. */
  @Post()
  @HttpCode(201)
  @Header('Cache-Control', 'no-store')
  create(@CurrentUser() user: User, @Param('eventId', ParseUUIDPipe) eventId: string) {
    return this.shares.create(user.id, eventId);
  }

  @Delete()
  @HttpCode(204)
  async stop(@CurrentUser() user: User, @Param('eventId', ParseUUIDPipe) eventId: string) {
    await this.shares.stop(user.id, eventId);
  }
}
