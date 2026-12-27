import { interfaceMessages, songTagsNote, versionOfNote } from '@missa/i18n';
import { Module } from '@nestjs/common';
import { CatalogModule, CatalogReview } from '../catalog';
import { Database, DatabaseModule } from '../database/database';
import { AccountDirectory, IdentityModule } from '../identity';
import { KernelModule } from '../kernel/kernel.module';
import { ModerationController } from './api/moderation.controller';
import { Moderation } from './application/moderation';
import { PostgresAuditLog } from './infrastructure/postgres-audit-log';

/** Composição do módulo: liga as portas da aplicação aos adaptadores (ADR-018). */
@Module({
  imports: [DatabaseModule, KernelModule, IdentityModule, CatalogModule],
  controllers: [ModerationController],
  providers: [
    PostgresAuditLog,
    {
      provide: Moderation,
      inject: [CatalogReview, AccountDirectory, PostgresAuditLog, Database],
      useFactory: (
        catalog: CatalogReview,
        accounts: AccountDirectory,
        audit: PostgresAuditLog,
        transactions: Database,
      ) =>
        new Moderation({
          catalog,
          accounts,
          audit,
          transactions,
          removedAccountName: interfaceMessages.server.removedAccount,
          approvedNote: interfaceMessages.server.versionApproved,
          describeTags: (tags) => songTagsNote(tags, interfaceMessages),
          describeVersionOf: (versionOf) => versionOfNote(versionOf, interfaceMessages),
        }),
    },
  ],
  exports: [Moderation],
})
export class ModerationModule {}
