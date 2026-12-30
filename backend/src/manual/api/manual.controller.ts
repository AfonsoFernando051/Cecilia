import { Controller, Get, Header, Inject, StreamableFile } from '@nestjs/common';
import { Public } from '../../identity';

export type ManualPdf = () => Promise<Buffer>;
export const MANUAL_PDF = Symbol('MANUAL_PDF');

/** O manual do usuário em PDF (BR70): sem conta, porque é igual para todos. */
@Controller('manual')
@Public(true)
export class ManualController {
  constructor(@Inject(MANUAL_PDF) private readonly manual: ManualPdf) {}

  @Get('pdf')
  @Header('Cache-Control', 'public, max-age=3600')
  async pdf() {
    return new StreamableFile(await this.manual(), {
      type: 'application/pdf',
      disposition: 'attachment; filename="manual-cecilia.pdf"',
    });
  }
}
