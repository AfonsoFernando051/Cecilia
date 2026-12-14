import { Module } from '@nestjs/common';
import { CatalogModule } from '../catalog';
import { Database, DatabaseModule } from '../database/database';
import { RandomIds } from '../kernel/infrastructure/random-ids';
import { SystemClock } from '../kernel/infrastructure/system-clock';
import { KernelModule } from '../kernel/kernel.module';
import { PlaylistsController } from './api/playlists.controller';
import { Playlists } from './application/playlists';
import { CatalogPublishedSongs } from './infrastructure/catalog-published-songs';
import { PostgresPlaylists } from './infrastructure/postgres-playlists';

/** Composição do módulo: liga as portas da aplicação aos adaptadores (ADR-018). */
@Module({
  imports: [DatabaseModule, KernelModule, CatalogModule],
  controllers: [PlaylistsController],
  providers: [
    PostgresPlaylists,
    CatalogPublishedSongs,
    {
      provide: Playlists,
      inject: [PostgresPlaylists, CatalogPublishedSongs, RandomIds, SystemClock, Database],
      useFactory: (
        playlists: PostgresPlaylists,
        catalog: CatalogPublishedSongs,
        ids: RandomIds,
        clock: SystemClock,
        transactions: Database,
      ) => new Playlists({ playlists, catalog, ids, clock, transactions }),
    },
  ],
  exports: [Playlists],
})
export class PlaylistsModule {}
