import type { User } from '@missa/domain';
import { Body, Controller, Get, Header, Inject, Put, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { AdminsOnly, CurrentUser } from '../../identity';
import { SignupNoticeSettings } from '../application/signup-notice-settings';

const preferencesSchema = z.strictObject({ push: z.boolean(), email: z.boolean() });

/** Se quem administra a plataforma quer saber das contas novas (BR85); cada um escolhe o seu. */
@Controller('admin/signup-notices')
@UseGuards(AdminsOnly)
export class SignupNoticesController {
  constructor(@Inject(SignupNoticeSettings) private readonly settings: SignupNoticeSettings) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  preferences(@CurrentUser() user: User) {
    return this.settings.of(user.id);
  }

  @Put()
  @Header('Cache-Control', 'no-store')
  change(
    @CurrentUser() user: User,
    @Body({ schema: preferencesSchema }) preferences: z.infer<typeof preferencesSchema>,
  ) {
    return this.settings.change(user.id, preferences);
  }
}
