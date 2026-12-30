import { Module } from '@nestjs/common';
import { CatalogModule, CatalogReferences } from '../catalog';
import { SystemClock } from '../kernel/infrastructure/system-clock';
import { KernelModule } from '../kernel/kernel.module';
import { Playlists, PlaylistsModule } from '../playlists';
import { Rosters, RostersModule } from '../rosters';
import { Setlists, SetlistShares, SetlistsModule } from '../setlists';
import { SongNotes, SongNotesModule } from '../song-notes';
import { OfflineController } from './api/offline.controller';
import { PlaylistOfflineController } from './api/playlist-offline.controller';
import { SharedSetlistController } from './api/shared-setlist.controller';
import { OfflinePackages } from './application/offline-packages';
import { PlaylistOfflinePackages } from './application/playlist-offline-packages';
import { SharedSetlistPackages } from './application/shared-setlist-packages';
import { NodeContentDigest } from './infrastructure/node-content-digest';

/** Composição do módulo: liga as portas da aplicação aos adaptadores (ADR-018). */
@Module({
  imports: [
    KernelModule,
    SetlistsModule,
    PlaylistsModule,
    CatalogModule,
    RostersModule,
    SongNotesModule,
  ],
  controllers: [OfflineController, PlaylistOfflineController, SharedSetlistController],
  providers: [
    NodeContentDigest,
    {
      provide: SharedSetlistPackages,
      inject: [SetlistShares, CatalogReferences, NodeContentDigest],
      useFactory: (shared: SetlistShares, catalog: CatalogReferences, digest: NodeContentDigest) =>
        new SharedSetlistPackages({ shared, catalog, digest }),
    },
    {
      provide: OfflinePackages,
      inject: [Setlists, CatalogReferences, Rosters, SongNotes, NodeContentDigest, SystemClock],
      useFactory: (
        setlists: Setlists,
        catalog: CatalogReferences,
        rosters: Rosters,
        songNotes: SongNotes,
        digest: NodeContentDigest,
        clock: SystemClock,
      ) => new OfflinePackages({ setlists, catalog, rosters, songNotes, digest, clock }),
    },
    {
      provide: PlaylistOfflinePackages,
      inject: [Playlists, CatalogReferences, SongNotes, NodeContentDigest, SystemClock],
      useFactory: (
        playlists: Playlists,
        catalog: CatalogReferences,
        songNotes: SongNotes,
        digest: NodeContentDigest,
        clock: SystemClock,
      ) => new PlaylistOfflinePackages({ playlists, catalog, songNotes, digest, clock }),
    },
  ],
})
export class SyncModule {}
