import type { Metrics } from '../../observability';
import { Logger } from '@nestjs/common';
import type { OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import type { AccountDeletions } from '../application/account-deletions';
import { PeriodicRounds } from '../../kernel/infrastructure/periodic-rounds';

const EVERY_MS = 60 * 60 * 1000;

/** Elimina as contas vencidas ao iniciar o backend e a cada hora (ADR-022). */
export class AccountPurgeSchedule implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(AccountPurgeSchedule.name);
  private readonly rounds = new PeriodicRounds(EVERY_MS, () => this.run());

  constructor(
    private readonly deletions: Pick<AccountDeletions, 'purgeDue'>,
    private readonly metrics?: Metrics,
  ) {}

  onApplicationBootstrap() {
    this.rounds.start();
  }

  /** Espera a rodada em andamento antes de o banco fechar. */
  async onModuleDestroy() {
    await this.rounds.stop();
  }

  private run() {
    return this.deletions
      .purgeDue()
      .then(() => this.metrics?.job('account_purge', true))
      .catch((error: unknown) => {
        this.metrics?.job('account_purge', false);
        // Só o tipo: a mensagem pode citar dados da conta. A próxima rodada tenta de novo.
        const kind = error instanceof Error ? error.name : 'unknown';
        this.logger.error(`Account purge failed: ${kind}`);
      });
  }
}
