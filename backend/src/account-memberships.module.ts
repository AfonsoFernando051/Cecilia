import { Global, Module } from '@nestjs/common';
import { DatabaseModule } from './database/database';
import { EventsModule, EventsOfSpace } from './events';
import {
  ACCOUNT_CONTENTS,
  ACCOUNT_MEMBERSHIPS,
  SPACE_CONTENTS,
  type AccountContent,
  type SpaceContent,
} from './identity';
import { AccountMembershipsOfMinistries, MinistriesModule } from './ministries';
import { PostgresAccountNotifications } from './notifications';
import { Playlists, PlaylistsModule } from './playlists';
import { SetlistsModule, SetlistsOfSpace } from './setlists';

/**
 * Liga as portas que `identity` declara aos módulos que guardam os dados, sem ciclo
 * (ADR-022, ADR-028).
 */
@Global()
@Module({
  imports: [DatabaseModule, MinistriesModule, EventsModule, SetlistsModule, PlaylistsModule],
  providers: [
    PostgresAccountNotifications,
    { provide: ACCOUNT_MEMBERSHIPS, useExisting: AccountMembershipsOfMinistries },
    {
      provide: ACCOUNT_CONTENTS,
      inject: [Playlists, PostgresAccountNotifications],
      useFactory: (
        playlists: Playlists,
        notifications: PostgresAccountNotifications,
      ): AccountContent[] => [{ erase: (userId) => playlists.eraseOf(userId) }, notifications],
    },
    {
      provide: SPACE_CONTENTS,
      // Os repertórios apontam para os eventos: saem antes deles.
      inject: [SetlistsOfSpace, EventsOfSpace],
      useFactory: (...contents: SpaceContent[]) => contents,
    },
  ],
  exports: [ACCOUNT_MEMBERSHIPS, ACCOUNT_CONTENTS, SPACE_CONTENTS],
})
export class AccountMembershipsModule {}
