import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { ApplicationConfig } from '../src/config';
import { Database } from '../src/database/database';

/**
 * O caso de uso delimita a transação com `run`, e os repositórios consultam por `query`, sem
 * receber a transação (ADR-018). Um valor de sessão gravado com escopo de transação mostra
 * se duas consultas caíram na mesma; uma tabela descartável mostra o que foi gravado.
 */
describe('Database transactions', () => {
  const schema = `transactions_${randomUUID().replaceAll('-', '')}`;
  const table = `${schema}.written`;
  let database: Database;

  beforeAll(async () => {
    const databaseUrl = process.env.TEST_DATABASE_URL;
    if (!databaseUrl) throw new Error('Defina TEST_DATABASE_URL para executar este teste.');
    // Só a URL do banco interessa a esta classe.
    database = new Database({ databaseUrl } as ApplicationConfig);
    await database.query(`CREATE SCHEMA ${schema}`, []);
    await database.query(`CREATE TABLE ${table} (value text NOT NULL)`, []);
  });

  beforeEach(() => database.query(`DELETE FROM ${table}`, []));

  afterAll(async () => {
    await database.query(`DROP SCHEMA ${schema} CASCADE`, []);
    await database.onModuleDestroy();
  });

  const mark = (value: string) =>
    database.query("SELECT set_config('missa.probe', $1, true)", [value]);
  /** `null` fora de uma transação marcada; o PostgreSQL devolve '' depois que ela termina. */
  const probe = async () => {
    const { rows } = await database.query<{ value: string | null }>(
      "SELECT current_setting('missa.probe', true) AS value",
      [],
    );
    return rows[0]?.value || null;
  };
  const write = (value: string) => database.query(`INSERT INTO ${table} VALUES ($1)`, [value]);
  const written = async () => {
    const { rows } = await database.query<{ value: string }>(
      `SELECT value FROM ${table} ORDER BY value`,
      [],
    );
    return rows.map(({ value }) => value);
  };
  /** Uma promessa e a função que a cumpre, para ordenar trabalho concorrente sem relógio. */
  const signal = () => {
    let fire!: () => void;
    const fired = new Promise<void>((resolve) => (fire = resolve));
    return { fired, fire };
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

  it('keeps simultaneous transactions apart and queries outside them out', async () => {
    const bothMarked = signal();
    let pending = 2;
    const markAndRead = async (value: string) => {
      await mark(value);
      pending -= 1;
      if (pending === 0) bothMarked.fire();
      await bothMarked.fired;
      return probe();
    };

    const seen = await Promise.all([
      database.run(() => markAndRead('A')),
      database.run(() => markAndRead('B')),
      bothMarked.fired.then(probe),
    ]);

    expect(seen).toEqual(['A', 'B', null]);
  });

  it('keeps what the work wrote when it succeeds', async () => {
    await database.run(() => write('kept'));

    expect(await written()).toEqual(['kept']);
  });

  it('rolls back what the work wrote and rethrows when it fails', async () => {
    const failure = new Error('work failed');

    await expect(
      database.run(async () => {
        await write('discarded');
        throw failure;
      }),
    ).rejects.toBe(failure);

    expect(await written()).toEqual([]);
  });

  it('opens a new transaction for work that outlives the one it started in', async () => {
    const ended = signal();
    let late: Promise<string | null> | undefined;

    await database.run(async () => {
      // Disparado sem `await`: continua depois do COMMIT.
      late = ended.fired.then(() =>
        database.run(async () => {
          await mark('late');
          return probe();
        }),
      );
    });
    ended.fire();

    expect(await late).toBe('late');
  });

  it('never sends a late query to the connection the transaction gave back', async () => {
    const ended = signal();
    let late: Promise<string | null> | undefined;

    await database.run(async () => {
      late = ended.fired.then(probe);
    });
    // A próxima transação recebe a conexão que acabou de voltar ao pool.
    const seenByLateQuery = await database.run(async () => {
      await mark('another request');
      ended.fire();
      return late;
    });

    expect(seenByLateQuery).toBeNull();
  });
});
