import { Body, Controller, HttpCode, Inject, Ip, Post } from '@nestjs/common';
import { PasswordResets } from '../application/password-resets';
import { Public } from './auth-guard';
import { confirmResetSchema, resetRequestSchema } from './auth-schemas';
import type { ConfirmResetBody, ResetRequestBody } from './auth-schemas';

@Controller('auth/password-reset')
@Public(true)
export class PasswordResetController {
  constructor(@Inject(PasswordResets) private readonly resets: PasswordResets) {}

  @Post()
  @HttpCode(202)
  async request(
    @Body({ schema: resetRequestSchema }) { email }: ResetRequestBody,
    @Ip() address: string,
  ): Promise<void> {
    await this.resets.request(email, address);
  }

  @Post('confirm')
  @HttpCode(204)
  async confirm(
    @Body({ schema: confirmResetSchema }) { token, password }: ConfirmResetBody,
    @Ip() address: string,
  ): Promise<void> {
    await this.resets.confirm(token, password, address);
  }
}
