import type { User } from '@missa/domain';
import { Controller, Get, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { DatabaseModule } from '../database/database';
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
  providers: [Accounts, { provide: APP_GUARD, useClass: BearerAuthGuard }],
})
export class IdentityModule {}

export { CurrentUser, Public } from './bearer-auth';
