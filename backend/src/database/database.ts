import { Inject, Injectable, Logger, Module } from '@nestjs/common';
import type { OnModuleDestroy } from '@nestjs/common';
import { Pool } from 'pg';
import type { QueryResult, QueryResultRow } from 'pg';
import { API_CONFIG } from '../config';
import type { ApplicationConfig } from '../config';

/** O que os casos de uso precisam para consultar, dentro ou fora de uma transação. */
export interface Queryable {
  query<Row extends QueryResultRow>(
    sql: string,
    values: readonly unknown[],
  ): Promise<QueryResult<Row>>;
}

async function sanitized<Result>(operation: () => Promise<Result>): Promise<Result> {
  try {
    return await operation();
  } catch {
    // PostgreSQL error details can contain values from the offending row.
    throw new Error('PostgreSQL query failed');
  }
}

@Injectable()
export class Database implements Queryable, OnModuleDestroy {
  private readonly pool: Pool;
  private readonly logger = new Logger(Database.name);

  constructor(@Inject(API_CONFIG) config: ApplicationConfig) {
    this.pool = new Pool({ connectionString: config.databaseUrl, connectionTimeoutMillis: 5_000 });
    this.pool.on('error', () =>
      this.logger.error('An idle PostgreSQL connection closed unexpectedly'),
    );
  }

  query<Row extends QueryResultRow>(sql: string, values: readonly unknown[]) {
    return sanitized(() => this.pool.query<Row>(sql, [...values]));
  }

  /** Executa tudo numa transação; uma exceção de `work` desfaz o que foi gravado. */
  async transaction<Result>(work: (tx: Queryable) => Promise<Result>): Promise<Result> {
    const client = await sanitized(() => this.pool.connect());
    const tx: Queryable = {
      query: <Row extends QueryResultRow>(sql: string, values: readonly unknown[]) =>
        sanitized(() => client.query<Row>(sql, [...values])),
    };
    let broken = false;
    try {
      await tx.query('BEGIN', []);
      const result = await work(tx);
      await tx.query('COMMIT', []);
      return result;
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {
        broken = true;
        this.logger.error('PostgreSQL rollback failed');
      });
      throw error;
    } finally {
      // Uma conexão que não desfez a transação não pode voltar ao pool.
      client.release(broken);
    }
  }

  async onModuleDestroy() {
    await this.pool.end();
  }
}

@Module({ providers: [Database], exports: [Database] })
export class DatabaseModule {}
