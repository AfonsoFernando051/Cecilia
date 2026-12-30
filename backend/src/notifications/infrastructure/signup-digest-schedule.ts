import { Logger } from '@nestjs/common';
import type { OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { PeriodicRounds } from '../../kernel/infrastructure/periodic-rounds';
import type { Metrics } from '../../observability';

/** De hora em hora: um e-mail recusado é tentado de novo sem insistir com o servidor de envio. */
const EVERY_MS = 60 * 60 * 1000;

/** Uma rodada do resumo de contas novas ao iniciar o backend e a cada hora (ADR-060). */
export class SignupDigestSchedule implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(SignupDigestSchedule.name);
  private readonly rounds = new PeriodicRounds(EVERY_MS, () => this.run());

  constructor(
    private readonly digest: { run(): Promise<{ readonly failed: number }> },
    private readonly metrics?: Pick<Metrics, 'job'>,
  ) {}

  onApplicationBootstrap() {
    this.rounds.start();
  }

  /** Espera a rodada em andamento antes de o banco fechar. */
  async onModuleDestroy() {
    await this.rounds.stop();
  }

  private async run() {
    try {
      const { failed } = await this.digest.run();
      this.metrics?.job('signup_digest', failed === 0);
      // Só a contagem: o erro do servidor de e-mail pode citar o endereço.
      if (failed > 0) this.logger.error(`Sign-up digest not sent to ${failed} administrators`);
    } catch (error: unknown) {
      this.metrics?.job('signup_digest', false);
      this.logger.error(
        `Sign-up digest round failed: ${error instanceof Error ? error.name : 'unknown'}`,
      );
    }
  }
}
