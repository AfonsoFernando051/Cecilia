import { interfaceMessages, songTagsNote } from '@missa/i18n';
import { Module } from '@nestjs/common';
import { CatalogModule, CatalogReview } from '../catalog';
import { Database, DatabaseModule } from '../database/database';
import { AccountDirectory, IdentityModule } from '../identity';
import { SystemClock } from '../kernel/infrastructure/system-clock';
import { KernelModule } from '../kernel/kernel.module';
import { ModerationController } from './api/moderation.controller';
import { Moderation } from './application/moderation';
import { PostgresAuditLog } from './infrastructure/postgres-audit-log';
import { PostgresRightsRecords } from './infrastructure/postgres-rights-records';

/** Composição do módulo: liga as portas da aplicação aos adaptadores (ADR-018). */
@Module({
  imports: [DatabaseModule, KernelModule, IdentityModule, CatalogModule],
  controllers: [ModerationController],
  providers: [
    PostgresAuditLog,
    PostgresRightsRecords,
    {
      provide: Moderation,
      inject: [
        CatalogReview,
        AccountDirectory,
        PostgresAuditLog,
        PostgresRightsRecords,
        Database,
        SystemClock,
      ],
      useFactory: (
        catalog: CatalogReview,
        accounts: AccountDirectory,
        audit: PostgresAuditLog,
        rights: PostgresRightsRecords,
        transactions: Database,
        clock: SystemClock,
      ) =>
        new Moderation({
          catalog,
          accounts,
          audit,
          rights,
          transactions,
          clock,
          removedAccountName: interfaceMessages.server.removedAccount,
          describeTags: (tags) => songTagsNote(tags, interfaceMessages),
        }),
    },
  ],
  exports: [Moderation],
})
export class ModerationModule {}
