import { Module } from '@nestjs/common';
import { Database, DatabaseModule } from '../database/database';
import { RandomIds } from '../kernel/infrastructure/random-ids';
import { SystemClock } from '../kernel/infrastructure/system-clock';
import { KernelModule } from '../kernel/kernel.module';
import { MomentTemplatesController } from './api/moment-templates.controller';
import { MomentTemplates } from './application/moment-templates';
import { TemplateReview } from './application/template-review';
import { TemplateSharing } from './application/template-sharing';
import { PostgresMomentTemplates } from './infrastructure/postgres-moment-templates';
import { PostgresTemplateSubmissions } from './infrastructure/postgres-template-submissions';

/** Composição do módulo: liga as portas da aplicação aos adaptadores (ADR-018). */
@Module({
  imports: [DatabaseModule, KernelModule],
  controllers: [MomentTemplatesController],
  providers: [
    PostgresMomentTemplates,
    PostgresTemplateSubmissions,
    {
      provide: MomentTemplates,
      inject: [
        PostgresMomentTemplates,
        PostgresTemplateSubmissions,
        RandomIds,
        SystemClock,
        Database,
      ],
      useFactory: (
        templates: PostgresMomentTemplates,
        submissions: PostgresTemplateSubmissions,
        ids: RandomIds,
        clock: SystemClock,
        transactions: Database,
      ) => new MomentTemplates({ templates, submissions, ids, clock, transactions }),
    },
    {
      provide: TemplateSharing,
      inject: [
        PostgresMomentTemplates,
        PostgresTemplateSubmissions,
        RandomIds,
        SystemClock,
        Database,
      ],
      useFactory: (
        templates: PostgresMomentTemplates,
        submissions: PostgresTemplateSubmissions,
        ids: RandomIds,
        clock: SystemClock,
        transactions: Database,
      ) => new TemplateSharing({ templates, submissions, ids, clock, transactions }),
    },
    {
      provide: TemplateReview,
      inject: [PostgresTemplateSubmissions],
      useFactory: (submissions: PostgresTemplateSubmissions) => new TemplateReview(submissions),
    },
  ],
  exports: [MomentTemplates, TemplateReview],
})
export class MomentTemplatesModule {}
