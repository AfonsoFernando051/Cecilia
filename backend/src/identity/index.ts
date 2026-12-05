import type { User } from '@missa/domain';
import { Controller, Get, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { DatabaseModule } from '../database/database';
import { AccountDirectory } from './account-directory';
import { Accounts } from './accounts';
import { BearerAuthGuard, CurrentUser } from './bearer-auth';

@Controller('me')
class IdentityController {
  @Get()
  me(@CurrentUser() user: User): User {
    return user;
  }
}

@Module({
  imports: [DatabaseModule],
  controllers: [IdentityController],
  providers: [Accounts, AccountDirectory, { provide: APP_GUARD, useClass: BearerAuthGuard }],
  exports: [AccountDirectory],
})
export class IdentityModule {}

export { AccountDirectory } from './account-directory';
export { CurrentUser, ModeratorsOnly, Public } from './bearer-auth';
