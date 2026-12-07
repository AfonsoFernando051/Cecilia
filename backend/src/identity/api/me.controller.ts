import type { User } from '@missa/domain';
import { Body, Controller, Get, Header, HttpCode, Inject, Ip, Post, Res } from '@nestjs/common';
import { AccountDeletions } from '../application/account-deletions';
import { CurrentUser } from './auth-guard';
import { deletionSchema } from './auth-schemas';
import type { DeletionBody } from './auth-schemas';
import { SessionCookies } from './session-cookies';
import type { CookieResponse } from './session-cookies';

@Controller('me')
export class MeController {
  constructor(
    @Inject(AccountDeletions) private readonly deletions: AccountDeletions,
    @Inject(SessionCookies) private readonly cookies: SessionCookies,
  ) {}

  @Get()
  me(@CurrentUser() user: User): User {
    return user;
  }

  /** Pede a exclusão da conta; o prazo para desfazer vai na resposta (ADR-022). */
  @Post('deletion')
  @HttpCode(202)
  @Header('Cache-Control', 'no-store')
  async requestDeletion(
    @CurrentUser() user: User,
    @Body({ schema: deletionSchema }) { password }: DeletionBody,
    @Ip() address: string,
    @Res({ passthrough: true }) response: CookieResponse,
  ) {
    const purgeAfter = await this.deletions.request(user, { password, address });
    // As sessões acabaram: o navegador não precisa guardar o que já não vale.
    this.cookies.clear(response);
    return { purgeAfter: purgeAfter.toISOString() };
  }
}
