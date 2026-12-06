import { Logger } from '@nestjs/common';
import type { ErrorLog } from '../application/ports';

/** Registro de falhas pelo logger do Nest, com o nome de quem registra como contexto. */
export class NestErrorLog implements ErrorLog {
  private readonly logger: Logger;

  constructor(context: string) {
    this.logger = new Logger(context);
  }

  error(message: string): void {
    this.logger.error(message);
  }
}
