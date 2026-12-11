import { Module } from '@nestjs/common';
import { CatalogModule, CatalogReferences } from '../catalog';
import { Database, DatabaseModule } from '../database/database';
import { Events, EventsModule, EventsOfSpace } from '../events';
import { RandomIds } from '../kernel/infrastructure/random-ids';
import { SystemClock } from '../kernel/infrastructure/system-clock';
import { KernelModule } from '../kernel/kernel.module';
import { MinistriesModule, MinistryAccess } from '../ministries';
import { RENDER_SETLIST_PDF, SetlistPdfController } from './api/setlist-pdf.controller';
import { SetlistPdf } from './application/setlist-pdf';
import { renderSetlistPdf } from './infrastructure/render-setlist-pdf';
import { SetlistsController } from './api/setlists.controller';
import { Setlists } from './application/setlists';
import { SetlistsOfSpace } from './application/setlists-of-space';
import { PostgresSetlistErasure } from './infrastructure/postgres-setlist-erasure';
import { PostgresSetlists } from './infrastructure/postgres-setlists';

/** Composição do módulo: liga as portas da aplicação aos adaptadores (ADR-018). */
@Module({
  imports: [DatabaseModule, KernelModule, EventsModule, MinistriesModule, CatalogModule],
  controllers: [SetlistsController, SetlistPdfController],
  providers: [
    PostgresSetlists,
    PostgresSetlistErasure,
    { provide: RENDER_SETLIST_PDF, useValue: renderSetlistPdf },
    {
      provide: SetlistPdf,
      inject: [PostgresSetlists, Events, MinistryAccess, CatalogReferences, Database],
      useFactory: (
        setlists: PostgresSetlists,
        events: Events,
        access: MinistryAccess,
        catalog: CatalogReferences,
        transactions: Database,
      ) => new SetlistPdf({ setlists, events, access, catalog, transactions }),
    },
    {
      provide: SetlistsOfSpace,
      inject: [PostgresSetlistErasure, EventsOfSpace],
      useFactory: (setlists: PostgresSetlistErasure, events: EventsOfSpace) =>
        new SetlistsOfSpace(setlists, events),
    },
    {
      provide: Setlists,
      inject: [
        PostgresSetlists,
        Events,
        MinistryAccess,
        CatalogReferences,
        Database,
        SystemClock,
        RandomIds,
      ],
      useFactory: (
        setlists: PostgresSetlists,
        events: Events,
        access: MinistryAccess,
        catalog: CatalogReferences,
        transactions: Database,
        clock: SystemClock,
        ids: RandomIds,
      ) => new Setlists({ setlists, events, access, catalog, transactions, clock, ids }),
    },
  ],
  exports: [Setlists, SetlistsOfSpace],
})
export class SetlistsModule {}
