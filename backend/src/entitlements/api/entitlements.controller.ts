import type { AccountEntitlements, User } from '@missa/domain';
import { Controller, Get, Header, Inject } from '@nestjs/common';
import { CurrentUser } from '../../identity';
import { Entitlements } from '../application/entitlements';

/** O plano e os direitos da conta da sessão (RF24, ADR-046). */
@Controller()
export class EntitlementsController {
  constructor(@Inject(Entitlements) private readonly entitlements: Entitlements) {}

  @Get('me/entitlements')
  @Header('Cache-Control', 'no-store')
  mine(@CurrentUser() user: User): Promise<AccountEntitlements> {
    return this.entitlements.of(user.id);
  }
}
