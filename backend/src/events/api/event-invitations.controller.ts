import { Controller, Get, Header, Inject, Param } from '@nestjs/common';
import { Public } from '../../identity';
import { EventGuests } from '../application/event-guests';
import { requireCode } from './event-guests.controller';

/** O convite que um link abre, com ou sem conta (BR62): o código é a credencial. */
@Public(true)
@Controller('event-invitations')
export class EventInvitationsController {
  constructor(@Inject(EventGuests) private readonly guests: EventGuests) {}

  @Get(':code')
  @Header('Cache-Control', 'private, no-store')
  preview(@Param('code') code: string) {
    return this.guests.preview(requireCode(code));
  }
}
