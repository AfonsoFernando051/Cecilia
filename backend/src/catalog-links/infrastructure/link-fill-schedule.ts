import type { Metrics } from '../../observability';
import { Logger } from '@nestjs/common';
import type { OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import type { LinkFill } from '../application/link-fill';
import type { RoundScheduler } from '../application/ports';

const EVERY_MS = 60 * 60 * 1000;
/** Folga para o relógio do processo e o do servidor não discordarem no fim da espera. */
const MARGIN_MS = 1000;

/**
 * Roda as rodadas do preenchimento de links ao iniciar o backend, a cada hora, quando um
 * pedido novo chega e quando um serviço em espera volta (ADR-032). Uma rodada por vez; a falha
 * de uma não segura a próxima.
 */
export class LinkFillSchedule implements RoundScheduler, OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(LinkFillSchedule.name);
  private timer: NodeJS.Timeout | undefined;
  private wake: NodeJS.Timeout | undefined;
  private running: Promise<void> = Promise.resolve();

  private fill: Pick<LinkFill, 'runRound'> | undefined;

  constructor(
    fill?: Pick<LinkFill, 'runRound'>,
    private readonly metrics?: Metrics,
  ) {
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
    clearTimeout(this.wake);
    await this.running;
  }

  soon() {
    this.running = this.running.then(async () => {
      try {
        if (!this.fill) return;
        this.wakeAt(await this.fill.runRound());
        this.metrics?.job('link_fill', true);
      } catch (error: unknown) {
        this.metrics?.job('link_fill', false);
        // Só o tipo: a mensagem pode citar música, chave ou resposta. A próxima rodada tenta de novo.
        const kind = error instanceof Error ? error.name : 'unknown';
        this.logger.error(`Link fill round failed: ${kind}`);
      }
    });
  }

  /**
   * Acorda quando o serviço em espera volta. Nunca além de uma hora: a rodada horária confere de
   * novo, e um prazo maior que o limite do `setTimeout` dispararia na hora e giraria em laço.
   */
  private wakeAt(moment: Date | null) {
    clearTimeout(this.wake);
    this.wake = undefined;
    if (!moment) return;
    const wait = Math.min(Math.max(0, moment.getTime() - Date.now()) + MARGIN_MS, EVERY_MS);
    this.wake = setTimeout(() => this.soon(), wait);
    this.wake.unref();
  }
}
