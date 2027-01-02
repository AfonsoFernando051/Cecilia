import { Module } from '@nestjs/common';
import { CatalogModule, CatalogReferences } from '../catalog';
import { Database, DatabaseModule } from '../database/database';
import { Events, EventsModule, EventsOfSpace } from '../events';
import { RandomIds } from '../kernel/infrastructure/random-ids';
import { SystemClock } from '../kernel/infrastructure/system-clock';
import { KernelModule } from '../kernel/kernel.module';
import { MinistriesModule, MinistryAccess } from '../ministries';
import {
  RENDER_SETLIST_FILES,
  SetlistFilesController,
  type SetlistFileRenderers,
} from './api/setlist-files.controller';
import { SetlistExport } from './application/setlist-export';
import { renderSetlistPdf } from './infrastructure/render-setlist-pdf';
import { renderSetlistSlides } from './infrastructure/render-setlist-slides';
import { SetlistSharesController } from './api/setlist-shares.controller';
import { SetlistsController } from './api/setlists.controller';
import { RehearsalSetlists } from './application/rehearsal-setlists';
import { SetlistShares } from './application/setlist-shares';
import { Setlists } from './application/setlists';
import { SetlistsOfSpace } from './application/setlists-of-space';
import { PostgresOccurrenceSetlists } from './infrastructure/postgres-occurrence-setlists';
import { PostgresSetlistActivity } from './infrastructure/postgres-setlist-activity';
import { PostgresSetlistErasure } from './infrastructure/postgres-setlist-erasure';
import { PostgresSetlistShares } from './infrastructure/postgres-setlist-shares';
import { PostgresSetlists } from './infrastructure/postgres-setlists';
import { RandomShareCodes } from './infrastructure/random-share-codes';

/** Composição do módulo: liga as portas da aplicação aos adaptadores (ADR-018). */
@Module({
  imports: [DatabaseModule, KernelModule, EventsModule, MinistriesModule, CatalogModule],
  controllers: [SetlistsController, SetlistFilesController, SetlistSharesController],
  providers: [
    PostgresSetlists,
    PostgresSetlistActivity,
    PostgresSetlistErasure,
    PostgresOccurrenceSetlists,
    PostgresSetlistShares,
    RandomShareCodes,
    {
      provide: RehearsalSetlists,
      inject: [PostgresSetlists],
      useFactory: (setlists: PostgresSetlists) => new RehearsalSetlists(setlists),
    },
    {
      provide: SetlistShares,
      inject: [
        PostgresSetlistShares,
        PostgresSetlists,
        Events,
        MinistryAccess,
        RandomShareCodes,
        Database,
        SystemClock,
        RandomIds,
      ],
      useFactory: (
        shares: PostgresSetlistShares,
        setlists: PostgresSetlists,
        events: Events,
        access: MinistryAccess,
        codes: RandomShareCodes,
        transactions: Database,
        clock: SystemClock,
        ids: RandomIds,
      ) =>
        new SetlistShares({
          shares,
          setlists,
          events,
          // O link é a autorização: o evento é lido sem exigir participação (ADR-041).
          sharedEvents: { find: (eventId) => events.findBehindShareLink(eventId) },
          access,
          sources: { nameOf: (ministryId) => access.sharingName(ministryId) },
          codes,
          transactions,
          clock,
          ids,
        }),
    },
    {
      provide: RENDER_SETLIST_FILES,
      useValue: { pdf: renderSetlistPdf, pptx: renderSetlistSlides } satisfies SetlistFileRenderers,
    },
    {
      provide: SetlistExport,
      inject: [PostgresSetlists, Events, MinistryAccess, CatalogReferences, Database],
      useFactory: (
        setlists: PostgresSetlists,
        events: Events,
        access: MinistryAccess,
        catalog: CatalogReferences,
        transactions: Database,
      ) => new SetlistExport({ setlists, events, access, catalog, transactions }),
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
  exports: [
    Setlists,
    SetlistsOfSpace,
    SetlistShares,
    RehearsalSetlists,
    PostgresOccurrenceSetlists,
    PostgresSetlistActivity,
  ],
})
export class SetlistsModule {}
