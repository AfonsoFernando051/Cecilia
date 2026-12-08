import { Global, Module } from '@nestjs/common';
import { EventsModule, EventsOfSpace } from './events';
import { ACCOUNT_MEMBERSHIPS, SPACE_CONTENTS, type SpaceContent } from './identity';
import { AccountMembershipsOfMinistries, MinistriesModule } from './ministries';
import { SetlistsModule, SetlistsOfSpace } from './setlists';

/**
 * Liga as portas que `identity` declara aos módulos que guardam os dados, sem ciclo
 * (ADR-022, ADR-028).
 */
@Global()
@Module({
  imports: [MinistriesModule, EventsModule, SetlistsModule],
  providers: [
    { provide: ACCOUNT_MEMBERSHIPS, useExisting: AccountMembershipsOfMinistries },
    {
      provide: SPACE_CONTENTS,
      // Os repertórios apontam para os eventos: saem antes deles.
      inject: [SetlistsOfSpace, EventsOfSpace],
      useFactory: (...contents: SpaceContent[]) => contents,
    },
  ],
  exports: [ACCOUNT_MEMBERSHIPS, SPACE_CONTENTS],
})
export class AccountMembershipsModule {}
