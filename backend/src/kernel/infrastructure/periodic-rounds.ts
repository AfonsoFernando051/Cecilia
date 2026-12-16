/**
 * Roda uma rotina ao iniciar e a cada intervalo, uma rodada de cada vez: o tique que chega com
 * outra em andamento é pulado, para uma rodada lenta não empilhar as seguintes. A rodada trata os
 * próprios erros; uma falha que escape dela não interrompe as próximas.
 */
export class PeriodicRounds {
  private timer: NodeJS.Timeout | undefined;
  private running: Promise<void> | null = null;

  constructor(
    private readonly everyMs: number,
    private readonly round: () => Promise<void>,
  ) {}

  start() {
    this.tick();
    this.timer = setInterval(() => this.tick(), this.everyMs);
    // A rotina não segura o processo aberto.
    this.timer.unref();
  }

  /** Espera a rodada em andamento, para o banco fechar só depois dela. */
  async stop() {
    clearInterval(this.timer);
    await this.running;
  }

  private tick() {
    if (this.running) return;
    this.running = this.round()
      .catch(() => undefined)
      .finally(() => (this.running = null));
  }
}
