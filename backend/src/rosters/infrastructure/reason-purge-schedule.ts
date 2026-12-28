import { Logger } from '@nestjs/common';
import type { OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { PeriodicRounds } from '../../kernel/infrastructure/periodic-rounds';
import type { Metrics } from '../../observability';
import type { Rosters } from '../application/rosters';

const EVERY_MS = 60 * 60 * 1000;

/** Apaga os motivos vencidos ao iniciar o backend e a cada hora (BR59). */
export class ReasonPurgeSchedule implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(ReasonPurgeSchedule.name);
  private readonly rounds = new PeriodicRounds(EVERY_MS, () => this.run());

  constructor(
    private readonly rosters: Pick<Rosters, 'forgetOldReasons'>,
    private readonly metrics?: Pick<Metrics, 'job'>,
  ) {}

  onApplicationBootstrap() {
    this.rounds.start();
  }

  /** Espera a rodada em andamento antes de o banco fechar. */
  async onModuleDestroy() {
    await this.rounds.stop();
  }

  private run() {
    return this.rosters
      .forgetOldReasons()
      .then(() => this.metrics?.job('roster_reason_purge', true))
      .catch((error: unknown) => {
        this.metrics?.job('roster_reason_purge', false);
        // Só o tipo: a mensagem pode citar o motivo. A próxima rodada tenta de novo.
        const kind = error instanceof Error ? error.name : 'unknown';
        this.logger.error(`Reason purge failed: ${kind}`);
      });
  }
}
