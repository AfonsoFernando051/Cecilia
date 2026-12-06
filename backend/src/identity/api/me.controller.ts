import type { User } from '@missa/domain';
import { Controller, Get } from '@nestjs/common';
import { CurrentUser } from './auth-guard';

@Controller('me')
export class MeController {
  @Get()
  me(@CurrentUser() user: User): User {
    return user;
  }
}
