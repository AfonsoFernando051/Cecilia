import { Controller, Get, Inject, UseGuards } from '@nestjs/common';
import { AdminsOnly } from '../../identity';
import { Usage } from '../application/usage';

/** Quanto o Cecília é usado, em totais, só para quem administra a plataforma (BR57). */
@Controller('admin/usage')
@UseGuards(AdminsOnly)
export class UsageController {
  constructor(@Inject(Usage) private readonly usage: Usage) {}

  @Get()
  report() {
    return this.usage.report();
  }
}
