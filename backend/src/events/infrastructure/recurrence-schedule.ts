import { Logger } from '@nestjs/common';
import type { OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import type { Metrics } from '../../observability';
import type { EventRecurrences } from '../application/recurrences';

const EVERY_MS = 60 * 60 * 1000;

/**
 * Gera as ocorrências que entram nos 90 dias ao iniciar o backend e a cada hora (ADR-043). Cada
 * regra só volta à fila quando o horizonte passa do que ela já gerou, e o banco recusa a mesma data
 * duas vezes: duas máquinas rodando juntas não duplicam nada.
 */
export class RecurrenceSchedule implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(RecurrenceSchedule.name);
  private timer: NodeJS.Timeout | undefined;
  private running: Promise<void> = Promise.resolve();

  constructor(
    private readonly recurrences: Pick<EventRecurrences, 'generateDue'>,
    private readonly metrics?: Pick<Metrics, 'job'>,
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
      this.recurrences
        .generateDue()
        .then(({ failures }) => {
          this.metrics?.job('event_recurrences', failures.length === 0);
          if (failures.length === 0) return;
          // As regras que falharam voltam na próxima rodada; as outras já foram geradas.
          const kinds = [...new Set(failures)].join(', ');
          this.logger.error(
            `Recurrence generation failed for ${failures.length} recurrences: ${kinds}`,
          );
        })
        .catch((error: unknown) => {
          this.metrics?.job('event_recurrences', false);
          // Só o tipo: a mensagem pode citar o título de um evento. A próxima rodada tenta de novo.
          const kind = error instanceof Error ? error.name : 'unknown';
          this.logger.error(`Recurrence generation failed: ${kind}`);
        }),
    );
  }
}
