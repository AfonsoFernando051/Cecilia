import type { SetlistPdfFormat, SetlistPdfSource } from '@missa/api-client';
import type { User } from '@missa/domain';
import {
  Controller,
  Get,
  Header,
  Inject,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Query,
  StreamableFile,
} from '@nestjs/common';
import { CurrentUser } from '../../identity';
import { SetlistExport, type SetlistExportDocument } from '../application/setlist-export';

export const RENDER_SETLIST_PDF = Symbol('RENDER_SETLIST_PDF');
type RenderPdf = (document: SetlistExportDocument) => Promise<Buffer>;

@Controller('events/:eventId/setlist/pdf')
export class SetlistPdfController {
  constructor(
    @Inject(SetlistExport) private readonly setlists: SetlistExport,
    @Inject(RENDER_SETLIST_PDF) private readonly render: RenderPdf,
  ) {}

  @Get(':source')
  @Header('Cache-Control', 'private, no-store')
  async export(
    @CurrentUser() user: User,
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Param('source', new ParseEnumPipe({ draft: 'draft', published: 'published' }))
    source: SetlistPdfSource,
    @Query('format', new ParseEnumPipe({ chords: 'chords', lyrics: 'lyrics' }, { optional: true }))
    format: SetlistPdfFormat = 'chords',
  ) {
    const document = await this.setlists.prepare(user.id, eventId, source, format);
    const pdf = await this.render(document);
    const suffix = format === 'lyrics' ? '-letra' : '';
    return new StreamableFile(pdf, {
      type: 'application/pdf',
      disposition: `attachment; filename="cecilia-repertorio-${eventId}-${source}${suffix}.pdf"`,
    });
  }
}
