import {
  setlistFileTypes,
  type SetlistExportContent,
  type SetlistExportFile,
  type SetlistExportSource,
} from '@missa/api-client';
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

type RenderFile = (document: SetlistExportDocument) => Promise<Buffer>;
export type SetlistFileRenderers = Readonly<Record<SetlistExportFile, RenderFile>>;
export const RENDER_SETLIST_FILES = Symbol('RENDER_SETLIST_FILES');

const source = new ParseEnumPipe({ draft: 'draft', published: 'published' });
const format = new ParseEnumPipe({ chords: 'chords', lyrics: 'lyrics' }, { optional: true });

/** O repertório em arquivo: PDF para imprimir, PowerPoint para projetar (ADR-045). */
@Controller('events/:eventId/setlist')
export class SetlistFilesController {
  constructor(
    @Inject(SetlistExport) private readonly setlists: SetlistExport,
    @Inject(RENDER_SETLIST_FILES) private readonly renderers: SetlistFileRenderers,
  ) {}

  @Get('pdf/:source')
  @Header('Cache-Control', 'private, no-store')
  pdf(
    @CurrentUser() user: User,
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Param('source', source) from: SetlistExportSource,
    @Query('format', format) content: SetlistExportContent = 'chords',
  ) {
    return this.export('pdf', user, eventId, from, content);
  }

  @Get('pptx/:source')
  @Header('Cache-Control', 'private, no-store')
  pptx(
    @CurrentUser() user: User,
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Param('source', source) from: SetlistExportSource,
    @Query('format', format) content: SetlistExportContent = 'chords',
  ) {
    return this.export('pptx', user, eventId, from, content);
  }

  private async export(
    file: SetlistExportFile,
    user: User,
    eventId: string,
    from: SetlistExportSource,
    content: SetlistExportContent,
  ) {
    const document = await this.setlists.prepare(user.id, eventId, from, content);
    const bytes = await this.renderers[file](document);
    const suffix = content === 'lyrics' ? '-letra' : '';
    return new StreamableFile(bytes, {
      type: setlistFileTypes[file],
      disposition: `attachment; filename="cecilia-repertorio-${eventId}-${from}${suffix}.${file}"`,
    });
  }
}
