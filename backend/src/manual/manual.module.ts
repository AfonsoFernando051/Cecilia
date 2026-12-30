import { interfaceMessages } from '@missa/i18n';
import { Module } from '@nestjs/common';
import { MANUAL_PDF, ManualController, type ManualPdf } from './api/manual.controller';
import { renderManualPdf } from './infrastructure/render-manual-pdf';

/** O texto só muda com uma versão nova do servidor: o arquivo é feito uma vez, no primeiro pedido. */
function onceRendered(): ManualPdf {
  let file: Promise<Buffer> | undefined;
  return () => {
    file ??= renderManualPdf(interfaceMessages.manual).catch((error: unknown) => {
      file = undefined;
      throw error;
    });
    return file;
  };
}

/** Composição do módulo: liga a rota ao arquivo (ADR-018). */
@Module({
  controllers: [ManualController],
  providers: [{ provide: MANUAL_PDF, useFactory: onceRendered }],
})
export class ManualModule {}
