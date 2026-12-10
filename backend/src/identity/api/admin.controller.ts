import { PLATFORM_ROLES, type PlatformRole, type User } from '@missa/domain';
import {
  Body,
  Controller,
  HttpCode,
  Inject,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { z } from 'zod';
import { PlatformRoles } from '../application/platform-roles';
import { AdminsOnly, CurrentUser } from './auth-guard';

const searchSchema = z.strictObject({
  query: z.string().max(200),
  page: z.number().int().min(1).max(10_000),
  pageSize: z.number().int().min(1).max(50),
});
const grantSchema = z.strictObject({ granted: z.boolean() });

@Controller('admin')
@UseGuards(AdminsOnly)
export class AdminController {
  constructor(@Inject(PlatformRoles) private readonly platformRoles: PlatformRoles) {}

  /** `POST` para o nome ou o e-mail procurado não ir no endereço, que proxies registram. */
  @Post('users/search')
  @HttpCode(200)
  search(@Body({ schema: searchSchema }) search: z.infer<typeof searchSchema>) {
    return this.platformRoles.search(search);
  }

  @Put('users/:userId/roles/:role')
  setRole(
    @CurrentUser() user: User,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Param('role', new ParseEnumPipe(Object.fromEntries(PLATFORM_ROLES.map((it) => [it, it]))))
    role: PlatformRole,
    @Body({ schema: grantSchema }) { granted }: z.infer<typeof grantSchema>,
  ) {
    return this.platformRoles.setRole(user, userId, role, granted);
  }
}
