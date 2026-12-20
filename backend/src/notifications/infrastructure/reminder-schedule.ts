import { Logger } from '@nestjs/common';
import type { OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { PeriodicRounds } from '../../kernel/infrastructure/periodic-rounds';
import type { Metrics } from '../../observability';
import type { ReminderDispatch } from '../application/reminder-dispatch';

const EVERY_MS = 60 * 1000;

/**
 * Uma rodada dos avisos ao iniciar o backend e a cada minuto (ADR-044). Duas máquinas podem rodar
 * juntas: o registro dos envios decide quem manda cada aviso.
 */
export class ReminderSchedule implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(ReminderSchedule.name);
  private readonly rounds = new PeriodicRounds(EVERY_MS, () => this.run());

  constructor(
    private readonly dispatch: Pick<ReminderDispatch, 'run'>,
    private readonly metrics?: Pick<Metrics, 'job' | 'pushDelivery' | 'pushSubscriptionExpired'>,
  ) {}

  onApplicationBootstrap() {
    this.rounds.start();
  }

  /** Espera a rodada em andamento antes de o banco fechar. */
  async onModuleDestroy() {
    await this.rounds.stop();
  }

  private run() {
    return this.dispatch
      .run()
      .then(({ outcomes }) => {
        for (const { platform, kind, result } of outcomes) {
          this.metrics?.pushDelivery(platform, kind, result);
          // A rodada apaga a inscrição que o serviço de push diz não valer mais.
          if (result === 'gone') this.metrics?.pushSubscriptionExpired(platform);
        }
        this.metrics?.job('push_reminders', true);
      })
      .catch((error: unknown) => {
        this.metrics?.job('push_reminders', false);
        // Só o tipo: a mensagem pode citar um evento ou um token. A próxima rodada tenta de novo.
        const kind = error instanceof Error ? error.name : 'unknown';
        this.logger.error(`Reminder round failed: ${kind}`);
      });
  }
}
