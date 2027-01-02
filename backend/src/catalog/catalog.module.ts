import { Module } from '@nestjs/common';
import { Database, DatabaseModule } from '../database/database';
import { RandomIds } from '../kernel/infrastructure/random-ids';
import { SystemClock } from '../kernel/infrastructure/system-clock';
import { KernelModule } from '../kernel/kernel.module';
import { PublicSongsController } from './api/public-songs.controller';
import { ArtistsController, SongsController } from './api/songs.controller';
import { CatalogIntake } from './application/catalog-intake';
import { CatalogReferences } from './application/catalog-references';
import { CatalogReview } from './application/catalog-review';
import { LinkGaps } from './application/link-gaps';
import { PublicSongLists } from './application/public-song-lists';
import { PublishedCatalog } from './application/published-catalog';
import { Songs } from './application/songs';
import { PostgresPublicSongs } from './infrastructure/postgres-public-songs';
import { PostgresReports } from './infrastructure/postgres-reports';
import { PostgresSongs } from './infrastructure/postgres-songs';
import { PostgresVersionReferences } from './infrastructure/postgres-version-references';

/** Composição do módulo: liga as portas da aplicação aos adaptadores (ADR-018). */
@Module({
  imports: [DatabaseModule, KernelModule],
  controllers: [SongsController, ArtistsController, PublicSongsController],
  providers: [
    PostgresSongs,
    PostgresPublicSongs,
    PostgresReports,
    PostgresVersionReferences,
    {
      provide: Songs,
      inject: [PostgresSongs, PostgresReports, Database, SystemClock, RandomIds],
      useFactory: (
        songs: PostgresSongs,
        reports: PostgresReports,
        transactions: Database,
        clock: SystemClock,
        ids: RandomIds,
      ) => new Songs({ songs, reports, transactions, clock, ids }),
    },
    {
      provide: CatalogIntake,
      inject: [PostgresSongs, Songs],
      useFactory: (songs: PostgresSongs, submissions: Songs) =>
        new CatalogIntake(songs, submissions),
    },
    {
      provide: CatalogReview,
      inject: [PostgresSongs, PostgresReports],
      useFactory: (songs: PostgresSongs, reports: PostgresReports) =>
        new CatalogReview(songs, reports),
    },
    {
      provide: CatalogReferences,
      inject: [PostgresVersionReferences],
      useFactory: (references: PostgresVersionReferences) => new CatalogReferences(references),
    },
    {
      provide: LinkGaps,
      inject: [PostgresSongs],
      useFactory: (songs: PostgresSongs) => new LinkGaps(songs),
    },
    {
      provide: PublishedCatalog,
      inject: [PostgresSongs],
      useFactory: (songs: PostgresSongs) => new PublishedCatalog(songs),
    },
    {
      provide: PublicSongLists,
      inject: [PostgresPublicSongs],
      useFactory: (songs: PostgresPublicSongs) => new PublicSongLists(songs),
    },
  ],
  exports: [CatalogIntake, CatalogReview, CatalogReferences, PublishedCatalog, LinkGaps],
})
export class CatalogModule {}
