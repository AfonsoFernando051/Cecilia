import type { Clock } from './clock';
import { ApplicationError } from './errors';
import type { Ids, Transactions } from './ports';

/**
 * Portas falsas do núcleo, para testar casos de uso sem banco (ADR-018). Só os testes as
 * importam; o servidor usa os adaptadores de `kernel/infrastructure` e o `Database`.
 */

/** Executa o trabalho na hora e conta como cada transação terminou. */
export class RecordingTransactions implements Transactions {
  opened = 0;
  committed = 0;
  rolledBack = 0;

  async run<Result>(work: () => Promise<Result>): Promise<Result> {
    this.opened += 1;
    try {
      const result = await work();
      this.committed += 1;
      return result;
    } catch (error) {
      this.rolledBack += 1;
      throw error;
    }
  }
}

export class FixedClock implements Clock {
  constructor(public instant: Date) {}

  now(): Date {
    return this.instant;
  }
}

export class SequentialIds implements Ids {
  private issued = 0;

  constructor(private readonly prefix: string) {}

  next(): string {
    this.issued += 1;
    return `${this.prefix}-${this.issued}`;
  }
}

/** O tipo e o código da recusa, para comparar com `toEqual`; outro erro volta como veio. */
export async function refusalOf(attempt: Promise<unknown>) {
  const error: unknown = await attempt.then(
    () => null,
    (reason: unknown) => reason,
  );
  return error instanceof ApplicationError ? { kind: error.kind, code: error.code } : error;
}
