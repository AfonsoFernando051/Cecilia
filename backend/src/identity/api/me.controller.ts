import type { User } from '@missa/domain';
import { Body, Controller, Get, Header, HttpCode, Inject, Ip, Post, Res } from '@nestjs/common';
import { AccountDeletions } from '../application/account-deletions';
import { GoogleLinking } from '../application/google-linking';
import { PasswordCreation } from '../application/password-creation';
import { CurrentUser } from './auth-guard';
import { createPasswordSchema, deletionSchema, linkGoogleSchema } from './auth-schemas';
import type { CreatePasswordBody, DeletionBody, LinkGoogleBody } from './auth-schemas';
import { SessionCookies } from './session-cookies';
import type { CookieResponse } from './session-cookies';

@Controller('me')
export class MeController {
  constructor(
    @Inject(AccountDeletions) private readonly deletions: AccountDeletions,
    @Inject(GoogleLinking) private readonly googleLinking: GoogleLinking,
    @Inject(PasswordCreation) private readonly passwordCreation: PasswordCreation,
    @Inject(SessionCookies) private readonly cookies: SessionCookies,
  ) {}

  @Get()
  me(@CurrentUser() user: User): User {
    return user;
  }

  /** Com o que a conta entra: dá à pessoa o que vincular e o que já está vinculado. */
  @Get('sign-in-methods')
  @Header('Cache-Control', 'no-store')
  signInMethods(@CurrentUser() user: User) {
    return this.googleLinking.signInMethodsOf(user.id);
  }

  /** Vincula uma conta Google a esta conta (ADR-029). */
  @Post('google')
  @HttpCode(204)
  @Header('Cache-Control', 'no-store')
  link(
    @CurrentUser() user: User,
    @Body({ schema: linkGoogleSchema }) { idToken, password }: LinkGoogleBody,
    @Ip() address: string,
  ) {
    return this.googleLinking.link(user, { idToken, password, address });
  }

  /** Dá a primeira senha à conta criada pelo Google, que a confirma (ADR-038). */
  @Post('password')
  @HttpCode(204)
  @Header('Cache-Control', 'no-store')
  createPassword(
    @CurrentUser() user: User,
    @Body({ schema: createPasswordSchema }) { idToken, password }: CreatePasswordBody,
    @Ip() address: string,
  ) {
    return this.passwordCreation.create(user, { idToken, password, address });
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
