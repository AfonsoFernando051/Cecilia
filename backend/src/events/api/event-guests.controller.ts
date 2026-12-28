import type { User } from '@missa/domain';
import {
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Inject,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { CurrentUser } from '../../identity';
import { EventGuests } from '../application/event-guests';

/** Convidados de um evento: quem gerencia convida e tira; o convidado sai (BR62, ADR-055). */
@Controller()
export class EventGuestsController {
  constructor(@Inject(EventGuests) private readonly guests: EventGuests) {}

  /** Os eventos em que a própria pessoa é convidada. */
  @Get('me/guest-events')
  @Header('Cache-Control', 'no-store')
  mine(@CurrentUser() user: User) {
    return this.guests.mine(user.id);
  }

  @Get('events/:eventId/guests')
  @Header('Cache-Control', 'no-store')
  of(@CurrentUser() user: User, @Param('eventId', ParseUUIDPipe) eventId: string) {
    return this.guests.of(user.id, eventId);
  }

  @Delete('events/:eventId/guests/:userId')
  @HttpCode(204)
  async remove(
    @CurrentUser() user: User,
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Param('userId', ParseUUIDPipe) guestId: string,
  ) {
    await this.guests.remove(user.id, eventId, guestId);
  }

  /** O código só aparece nesta resposta: nenhum cache pode guardá-la. */
  @Post('events/:eventId/guest-links')
  @HttpCode(201)
  @Header('Cache-Control', 'no-store')
  createLink(@CurrentUser() user: User, @Param('eventId', ParseUUIDPipe) eventId: string) {
    return this.guests.createLink(user.id, eventId);
  }

  @Delete('events/:eventId/guest-links')
  @HttpCode(204)
  async stopLinks(@CurrentUser() user: User, @Param('eventId', ParseUUIDPipe) eventId: string) {
    await this.guests.stopLinks(user.id, eventId);
  }

  @Post('event-invitations/:code/accept')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  accept(@CurrentUser() user: User, @Param('code') code: string) {
    return this.guests.accept(user.id, requireCode(code));
  }
}

/** Os códigos gerados têm 32 caracteres em base64url; outro formato nem chega ao banco. */
const INVITATION_CODE = /^[A-Za-z0-9_-]{16,64}$/;

export function requireCode(code: string): string {
  if (!INVITATION_CODE.test(code)) throw new NotFoundException('event-invitation-not-found');
  return code;
}
