import type { User } from '@missa/domain';
import { Controller, Get, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { API_CONFIG } from '../config';
import type { ApplicationConfig } from '../config';
import { DatabaseModule } from '../database/database';
import { AccessTokens } from './access-tokens';
import { AttemptLimiter } from './attempt-limiter';
import { AccountDirectory } from './account-directory';
import { AuthGuard, CurrentUser } from './auth-guard';
import { CookieAuthController } from './cookie-auth-controller';
import { GoogleIdTokens } from './google-id-tokens';
import { Mailer } from './mailer';
import { OutboxMailer } from './outbox-mailer';
import { PasswordResetController } from './password-reset-controller';
import { PasswordResets } from './password-resets';
import { Passwords } from './passwords';
import { SessionCookies } from './session-cookies';
import { Sessions } from './sessions';
import { SmtpMailer } from './smtp-mailer';
import { TokenAuthController } from './token-auth-controller';

@Controller('me')
class IdentityController {
  @Get()
  me(@CurrentUser() user: User): User {
    return user;
  }
}

const mailer = {
  provide: Mailer,
  inject: [API_CONFIG],
  useFactory: ({ mail }: ApplicationConfig): Mailer =>
    mail.kind === 'smtp' ? new SmtpMailer(mail.url, mail.from) : new OutboxMailer(mail.directory),
};

@Module({
  imports: [DatabaseModule],
  controllers: [
    IdentityController,
    TokenAuthController,
    CookieAuthController,
    PasswordResetController,
  ],
  providers: [
    AccessTokens,
    AccountDirectory,
    AttemptLimiter,
    GoogleIdTokens,
    mailer,
    PasswordResets,
    Passwords,
    SessionCookies,
    Sessions,
    { provide: APP_GUARD, useClass: AuthGuard },
  ],
  exports: [AccountDirectory],
})
export class IdentityModule {}

export { AccountDirectory } from './account-directory';
export { CurrentUser, ModeratorsOnly, Public } from './auth-guard';
