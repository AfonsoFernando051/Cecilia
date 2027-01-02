import { Module } from '@nestjs/common';
import { CatalogIntake, CatalogModule } from '../catalog';
import { CatalogLinksModule, HttpLinkSearch } from '../catalog-links';
import { Database, DatabaseModule } from '../database/database';
import { Moderation, ModerationModule } from '../moderation';
import { SongImportController } from './api/song-import.controller';
import { SongImport } from './application/song-import';
import { VideoTexts } from './application/video-texts';

/** Composição do módulo: liga as portas da aplicação aos adaptadores (ADR-018, ADR-061). */
@Module({
  imports: [DatabaseModule, CatalogModule, CatalogLinksModule, ModerationModule],
  controllers: [SongImportController],
  providers: [
    {
      provide: VideoTexts,
      inject: [HttpLinkSearch],
      useFactory: (search: HttpLinkSearch) => new VideoTexts(search),
    },
    {
      provide: SongImport,
      inject: [CatalogIntake, Moderation, Database],
      useFactory: (catalog: CatalogIntake, moderation: Moderation, transactions: Database) =>
        new SongImport({
          catalog,
          transactions,
          approval: {
            approve: (actor, versionId) => moderation.review(actor, versionId, { kind: 'approve' }),
          },
        }),
    },
  ],
})
export class SongImportModule {}
