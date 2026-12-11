import { Module } from '@nestjs/common';
import { Database, DatabaseModule } from '../database/database';
import { RandomIds } from '../kernel/infrastructure/random-ids';
import { SystemClock } from '../kernel/infrastructure/system-clock';
import { KernelModule } from '../kernel/kernel.module';
import { ArtistsController, SongsController } from './api/songs.controller';
import { CatalogReferences } from './application/catalog-references';
import { CatalogReview } from './application/catalog-review';
import { LinkGaps } from './application/link-gaps';
import { PublishedCatalog } from './application/published-catalog';
import { Songs } from './application/songs';
import { PostgresReports } from './infrastructure/postgres-reports';
import { PostgresSongs } from './infrastructure/postgres-songs';
import { PostgresVersionReferences } from './infrastructure/postgres-version-references';

/** Composição do módulo: liga as portas da aplicação aos adaptadores (ADR-018). */
@Module({
  imports: [DatabaseModule, KernelModule],
  controllers: [SongsController, ArtistsController],
  providers: [
    PostgresSongs,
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
      provide: CatalogReview,
      inject: [PostgresSongs, PostgresReports],
      useFactory: (songs: PostgresSongs, reports: PostgresReports) =>
        new CatalogReview(songs, reports),
    },
    {
      provide: CatalogReferences,
      inject: [PostgresVersionReferences, SystemClock],
      useFactory: (references: PostgresVersionReferences, clock: SystemClock) =>
        new CatalogReferences(references, clock),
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
  ],
  exports: [CatalogReview, CatalogReferences, PublishedCatalog, LinkGaps],
})
export class CatalogModule {}
