import type { ServerResponse } from 'node:http';
import { Controller, Get, Inject, Res } from '@nestjs/common';
import { Database } from './database/database';
import { Public } from './identity';

/** Vida (o processo responde) separada de prontidão (o banco responde). */
@Controller('health')
@Public(true)
export class HealthController {
  constructor(@Inject(Database) private readonly database: Database) {}

  @Get()
  liveness() {
    return { status: 'ok' };
  }

  @Get('ready')
  async readiness(@Res({ passthrough: true }) response: ServerResponse) {
    try {
      await this.database.query('SELECT 1', []);
      return { status: 'ok' };
    } catch {
      response.statusCode = 503;
      return { status: 'unavailable' };
    }
  }
}
