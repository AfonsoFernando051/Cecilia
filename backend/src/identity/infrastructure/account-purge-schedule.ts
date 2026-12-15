import type { Metrics } from '../../observability';
import { Logger } from '@nestjs/common';
import type { OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import type { AccountDeletions } from '../application/account-deletions';

const EVERY_MS = 60 * 60 * 1000;

/** Elimina as contas vencidas ao iniciar o backend e a cada hora (ADR-022). */
export class AccountPurgeSchedule implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(AccountPurgeSchedule.name);
  private timer: NodeJS.Timeout | undefined;
  private running: Promise<void> = Promise.resolve();

  constructor(
    private readonly deletions: Pick<AccountDeletions, 'purgeDue'>,
    private readonly metrics?: Metrics,
  ) {}

  onApplicationBootstrap() {
    this.run();
    this.timer = setInterval(() => this.run(), EVERY_MS);
    // A rotina não segura o processo aberto.
    this.timer.unref();
  }

  /** Espera a rodada em andamento antes de o banco fechar. */
  async onModuleDestroy() {
    clearInterval(this.timer);
    await this.running;
  }

  private run() {
    this.running = this.running.then(() =>
      this.deletions
        .purgeDue()
        .then(() => this.metrics?.job('account_purge', true))
        .catch((error: unknown) => {
          this.metrics?.job('account_purge', false);
          // Só o tipo: a mensagem pode citar dados da conta. A próxima rodada tenta de novo.
          const kind = error instanceof Error ? error.name : 'unknown';
          this.logger.error(`Account purge failed: ${kind}`);
        }),
    );
  }
}
