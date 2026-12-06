import { Body, Controller, HttpCode, Inject, Ip, Post, UseFilters } from '@nestjs/common';
import { RetryAfterFilter } from './attempt-limiter';
import { confirmResetSchema, resetRequestSchema } from './auth-schemas';
import type { ConfirmResetBody, ResetRequestBody } from './auth-schemas';
import { Public } from './auth-guard';
import { PasswordResets } from './password-resets';

@Controller('auth/password-reset')
@Public(true)
@UseFilters(RetryAfterFilter)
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
