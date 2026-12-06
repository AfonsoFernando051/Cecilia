import { Module } from '@nestjs/common';
import { CatalogModule, CatalogReferences } from '../catalog';
import { SystemClock } from '../kernel/infrastructure/system-clock';
import { KernelModule } from '../kernel/kernel.module';
import { Setlists, SetlistsModule } from '../setlists';
import { OfflineController } from './api/offline.controller';
import { OfflinePackages } from './application/offline-packages';
import { NodeContentDigest } from './infrastructure/node-content-digest';

/** Composição do módulo: liga as portas da aplicação aos adaptadores (ADR-018). */
@Module({
  imports: [KernelModule, SetlistsModule, CatalogModule],
  controllers: [OfflineController],
  providers: [
    NodeContentDigest,
    {
      provide: OfflinePackages,
      inject: [Setlists, CatalogReferences, NodeContentDigest, SystemClock],
      useFactory: (
        setlists: Setlists,
        catalog: CatalogReferences,
        digest: NodeContentDigest,
        clock: SystemClock,
      ) => new OfflinePackages({ setlists, catalog, digest, clock }),
    },
  ],
})
export class SyncModule {}
