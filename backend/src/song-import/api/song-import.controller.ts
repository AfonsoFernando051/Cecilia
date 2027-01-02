import { MEDIA_REFERENCE_MAX_LENGTH, type User } from '@missa/domain';
import { Body, Controller, HttpCode, Inject, Post, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { songSubmissionSchema } from '../../catalog';
import { CurrentUser, SongImportersOnly } from '../../identity';
import { SongImport } from '../application/song-import';
import { VideoTexts } from '../application/video-texts';

const videoSchema = z.strictObject({ url: z.string().max(MEDIA_REFERENCE_MAX_LENGTH) });
const importSchema = z.strictObject({ song: songSubmissionSchema, publish: z.boolean() });
type ImportInput = z.infer<typeof importSchema>;

/** Importação de músicas em lote, só para quem modera ou administra (BR89, ADR-061). */
@Controller('song-imports')
@UseGuards(SongImportersOnly)
export class SongImportController {
  constructor(
    @Inject(SongImport) private readonly imports: SongImport<ImportInput['song']>,
    @Inject(VideoTexts) private readonly texts: VideoTexts,
  ) {}

  @Post()
  import(@CurrentUser() user: User, @Body({ schema: importSchema }) input: ImportInput) {
    return this.imports.import(user, input);
  }

  /** `POST` com o endereço no corpo, para ele não ficar nos registros de acesso. */
  @Post('video-texts')
  @HttpCode(200)
  videoText(@Body({ schema: videoSchema }) { url }: z.infer<typeof videoSchema>) {
    return this.texts.read(url);
  }
}
