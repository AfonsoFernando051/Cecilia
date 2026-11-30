import { Inject, Injectable, Logger, Module } from '@nestjs/common';
import type { OnModuleDestroy } from '@nestjs/common';
import { Pool } from 'pg';
import type { QueryResultRow } from 'pg';
import { API_CONFIG } from '../config';
import type { ApplicationConfig } from '../config';

@Injectable()
export class Database implements OnModuleDestroy {
  private readonly pool: Pool;
  private readonly logger = new Logger(Database.name);

  constructor(@Inject(API_CONFIG) config: ApplicationConfig) {
    this.pool = new Pool({ connectionString: config.databaseUrl, connectionTimeoutMillis: 5_000 });
    this.pool.on('error', () =>
      this.logger.error('An idle PostgreSQL connection closed unexpectedly'),
    );
  }

  async query<Row extends QueryResultRow>(sql: string, values: readonly unknown[]) {
    try {
      return await this.pool.query<Row>(sql, [...values]);
    } catch {
      // PostgreSQL error details can contain values from the offending row.
      throw new Error('PostgreSQL query failed');
    }
  }

  async onModuleDestroy() {
    await this.pool.end();
  }
}

@Module({ providers: [Database], exports: [Database] })
export class DatabaseModule {}
