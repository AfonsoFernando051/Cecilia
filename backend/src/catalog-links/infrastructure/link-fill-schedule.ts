import { Logger } from '@nestjs/common';
import type { OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import type { LinkFill } from '../application/link-fill';
import type { RoundScheduler } from '../application/ports';

const EVERY_MS = 60 * 60 * 1000;

/**
 * Roda as rodadas do preenchimento de links ao iniciar o backend, a cada hora e quando um
 * pedido novo chega (ADR-032). Uma rodada por vez; a falha de uma não segura a próxima.
 */
export class LinkFillSchedule implements RoundScheduler, OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(LinkFillSchedule.name);
  private timer: NodeJS.Timeout | undefined;
  private running: Promise<void> = Promise.resolve();

  private fill: Pick<LinkFill, 'runRound'> | undefined;

  constructor(fill?: Pick<LinkFill, 'runRound'>) {
    this.fill = fill;
  }

  /** `LinkFill` precisa do agendador e o agendador, dele: a composição liga os dois depois. */
  bind(fill: Pick<LinkFill, 'runRound'>) {
    this.fill = fill;
  }

  onApplicationBootstrap() {
    this.soon();
    this.timer = setInterval(() => this.soon(), EVERY_MS);
    // A rotina não segura o processo aberto.
    this.timer.unref();
  }

  /** Espera a rodada em andamento antes de o banco fechar. */
  async onModuleDestroy() {
    clearInterval(this.timer);
    await this.running;
  }

  soon() {
    this.running = this.running.then(() =>
      (this.fill?.runRound() ?? Promise.resolve()).catch((error: unknown) => {
        // Só o tipo: a mensagem pode citar música, chave ou resposta. A próxima rodada tenta de novo.
        const kind = error instanceof Error ? error.name : 'unknown';
        this.logger.error(`Link fill round failed: ${kind}`);
      }),
    );
  }
}
