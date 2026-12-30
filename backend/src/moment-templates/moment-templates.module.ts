import { Module } from '@nestjs/common';
import { Database, DatabaseModule } from '../database/database';
import { RandomIds } from '../kernel/infrastructure/random-ids';
import { SystemClock } from '../kernel/infrastructure/system-clock';
import { KernelModule } from '../kernel/kernel.module';
import { MomentTemplatesController } from './api/moment-templates.controller';
import { MomentTemplates } from './application/moment-templates';
import { PostgresMomentTemplates } from './infrastructure/postgres-moment-templates';

/** Composição do módulo: liga as portas da aplicação aos adaptadores (ADR-018). */
@Module({
  imports: [DatabaseModule, KernelModule],
  controllers: [MomentTemplatesController],
  providers: [
    PostgresMomentTemplates,
    {
      provide: MomentTemplates,
      inject: [PostgresMomentTemplates, RandomIds, SystemClock, Database],
      useFactory: (
        templates: PostgresMomentTemplates,
        ids: RandomIds,
        clock: SystemClock,
        transactions: Database,
      ) => new MomentTemplates({ templates, ids, clock, transactions }),
    },
  ],
  exports: [MomentTemplates],
})
export class MomentTemplatesModule {}
