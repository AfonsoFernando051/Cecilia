import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ApplicationConfig } from '../src/config';
import { Database } from '../src/database/database';

/**
 * O caso de uso delimita a transação com `run`, e os repositórios consultam por `query`, sem
 * receber a transação (ADR-018). Um valor de sessão gravado com escopo de transação mostra
 * se duas consultas caíram na mesma.
 */
describe('Database transactions', () => {
  let database: Database;

  beforeAll(() => {
    const databaseUrl = process.env.TEST_DATABASE_URL;
    if (!databaseUrl) throw new Error('Defina TEST_DATABASE_URL para executar este teste.');
    // Só a URL do banco interessa a esta classe.
    database = new Database({ databaseUrl } as ApplicationConfig);
  });

  afterAll(() => database.onModuleDestroy());

  const mark = (value: string) =>
    database.query("SELECT set_config('missa.probe', $1, true)", [value]);
  const probe = async () => {
    const { rows } = await database.query<{ value: string | null }>(
      "SELECT current_setting('missa.probe', true) AS value",
      [],
    );
    return rows[0]?.value ?? null;
  };

  it('runs every query made during the work in one transaction', async () => {
    const seen = await database.run(async () => {
      await mark('inside');
      return probe();
    });

    expect(seen).toBe('inside');
  });

  it('joins the open transaction when run is called inside another', async () => {
    const seen = await database.run(async () => {
      await mark('outer');
      return database.run(probe);
    });

    expect(seen).toBe('outer');
  });

  it('leaves later queries outside the finished transaction', async () => {
    await database.run(() => mark('finished'));

    expect(await probe()).not.toBe('finished');
  });

  it('rolls back and rethrows when the work fails', async () => {
    const failure = new Error('work failed');
    let insideAfterFailure: string | null = null;

    await expect(
      database.run(async () => {
        await mark('discarded');
        throw failure;
      }),
    ).rejects.toBe(failure);
    await database.run(async () => {
      insideAfterFailure = await probe();
    });

    expect(insideAfterFailure).not.toBe('discarded');
  });
});
