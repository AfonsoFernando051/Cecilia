import { Module } from '@nestjs/common';
import { CatalogModule, CatalogReferences } from '../catalog';
import { DatabaseModule } from '../database/database';
import { SongNotesController } from './api/song-notes.controller';
import { SongNotes } from './application/song-notes';
import { PostgresSongNotes } from './infrastructure/postgres-song-notes';

/** Composição do módulo: liga as portas da aplicação aos adaptadores (ADR-018). */
@Module({
  imports: [DatabaseModule, CatalogModule],
  controllers: [SongNotesController],
  providers: [
    PostgresSongNotes,
    {
      provide: SongNotes,
      inject: [PostgresSongNotes, CatalogReferences],
      useFactory: (notes: PostgresSongNotes, catalog: CatalogReferences) =>
        new SongNotes(notes, {
          has: async (songId) => (await catalog.currentVersions([songId])).has(songId),
        }),
    },
  ],
  exports: [SongNotes],
})
export class SongNotesModule {}
