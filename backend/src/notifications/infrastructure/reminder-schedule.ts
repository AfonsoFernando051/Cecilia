import { Logger } from '@nestjs/common';
import type { OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { PeriodicRounds } from '../../kernel/infrastructure/periodic-rounds';
import type { Metrics } from '../../observability';
import type { DispatchReport } from '../application/notice-delivery';

const EVERY_MS = 60 * 1000;

/**
 * Uma rodada dos avisos ao iniciar o backend e a cada minuto (ADR-044). Duas máquinas podem rodar
 * juntas: o registro dos envios decide quem manda cada aviso.
 */
export class ReminderSchedule implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(ReminderSchedule.name);
  private readonly rounds = new PeriodicRounds(EVERY_MS, () => this.run());

  constructor(
    private readonly dispatch: { run(): Promise<DispatchReport> },
    private readonly metrics?: Pick<Metrics, 'job' | 'pushDelivery' | 'pushSubscriptionExpired'>,
    /** Cada rotina conta as próprias rodadas: a que falha não se esconde atrás da outra. */
    private readonly task:
      'push_reminders' | 'roster_notices' | 'signup_notices' = 'push_reminders',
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
        this.metrics?.job(this.task, true);
      })
      .catch((error: unknown) => {
        this.metrics?.job(this.task, false);
        // Só o tipo: a mensagem pode citar um evento ou um token. A próxima rodada tenta de novo.
        const kind = error instanceof Error ? error.name : 'unknown';
        this.logger.error(`Reminder round failed: ${kind}`);
      });
  }
}
