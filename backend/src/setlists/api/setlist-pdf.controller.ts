import type { SetlistPdfSource } from '@missa/api-client';
import type { User } from '@missa/domain';
import {
  Controller,
  Get,
  Header,
  Inject,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  StreamableFile,
} from '@nestjs/common';
import { CurrentUser } from '../../identity';
import { SetlistPdf, type SetlistPdfDocument } from '../application/setlist-pdf';

export const RENDER_SETLIST_PDF = Symbol('RENDER_SETLIST_PDF');
type RenderPdf = (document: SetlistPdfDocument) => Promise<Buffer>;

@Controller('events/:eventId/setlist/pdf')
export class SetlistPdfController {
  constructor(
    @Inject(SetlistPdf) private readonly setlists: SetlistPdf,
    @Inject(RENDER_SETLIST_PDF) private readonly render: RenderPdf,
  ) {}

  @Get(':source')
  @Header('Cache-Control', 'private, no-store')
  async export(
    @CurrentUser() user: User,
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Param('source', new ParseEnumPipe({ draft: 'draft', published: 'published' }))
    source: SetlistPdfSource,
  ) {
    const document = await this.setlists.prepare(user.id, eventId, source);
    const pdf = await this.render(document);
    return new StreamableFile(pdf, {
      type: 'application/pdf',
      disposition: `attachment; filename="cecilia-repertorio-${eventId}-${source}.pdf"`,
    });
  }
}
