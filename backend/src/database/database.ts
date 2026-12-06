import { AsyncLocalStorage } from 'node:async_hooks';
import { Inject, Injectable, Logger, Module } from '@nestjs/common';
import type { OnModuleDestroy } from '@nestjs/common';
import { Pool } from 'pg';
import type { QueryResult, QueryResultRow } from 'pg';
import { API_CONFIG } from '../config';
import type { ApplicationConfig } from '../config';
import type { Transactions } from '../kernel/application/ports';

/** O que os repositórios precisam para consultar, dentro ou fora de uma transação. */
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
export class Database implements Queryable, Transactions, OnModuleDestroy {
  private readonly pool: Pool;
  private readonly logger = new Logger(Database.name);
  /** A transação aberta por `run` na cadeia assíncrona atual, se houver. */
  private readonly openTransaction = new AsyncLocalStorage<Queryable>();

  constructor(@Inject(API_CONFIG) config: ApplicationConfig) {
    this.pool = new Pool({ connectionString: config.databaseUrl, connectionTimeoutMillis: 5_000 });
    this.pool.on('error', () =>
      this.logger.error('An idle PostgreSQL connection closed unexpectedly'),
    );
  }

  /** Na transação aberta por `run`, se houver; senão, numa conexão livre do pool. */
  query<Row extends QueryResultRow>(sql: string, values: readonly unknown[]) {
    const tx = this.openTransaction.getStore();
    if (tx) return tx.query<Row>(sql, values);
    return sanitized(() => this.pool.query<Row>(sql, [...values]));
  }

  /**
   * Tudo o que `work` consultar entra numa transação; uma exceção desfaz o que foi gravado.
   * Dentro de outra transação, junta-se a ela (ADR-018).
   */
  async run<Result>(work: () => Promise<Result>): Promise<Result> {
    if (this.openTransaction.getStore()) return work();
    const client = await sanitized(() => this.pool.connect());
    const tx: Queryable = {
      query: <Row extends QueryResultRow>(sql: string, values: readonly unknown[]) =>
        sanitized(() => client.query<Row>(sql, [...values])),
    };
    let broken = false;
    try {
      await tx.query('BEGIN', []);
      const result = await this.openTransaction.run(tx, work);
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
