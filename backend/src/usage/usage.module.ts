import { Module } from '@nestjs/common';
import { EventActivity, EventsModule } from '../events';
import { AccountActivity, IdentityModule } from '../identity';
import { SystemClock } from '../kernel/infrastructure/system-clock';
import { KernelModule } from '../kernel/kernel.module';
import { MinistriesModule, MinistryActivity } from '../ministries';
import { SetlistActivity, SetlistsModule } from '../setlists';
import { UsageController } from './api/usage.controller';
import { Usage } from './application/usage';

/** Composição do módulo: cada fato vem do módulo dono dele, sem tabela própria (ADR-050). */
@Module({
  imports: [KernelModule, IdentityModule, MinistriesModule, EventsModule, SetlistsModule],
  controllers: [UsageController],
  providers: [
    {
      provide: Usage,
      inject: [AccountActivity, MinistryActivity, EventActivity, SetlistActivity, SystemClock],
      useFactory: (
        accounts: AccountActivity,
        ministries: MinistryActivity,
        events: EventActivity,
        setlists: SetlistActivity,
        clock: SystemClock,
      ) => new Usage({ accounts, ministries, events, setlists }, clock),
    },
  ],
})
export class UsageModule {}
