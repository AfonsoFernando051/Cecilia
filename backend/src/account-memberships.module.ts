import { Global, Module } from '@nestjs/common';
import { DatabaseModule } from './database/database';
import { EventGuests, EventsModule, EventsOfSpace } from './events';
import {
  ACCOUNT_CONTENTS,
  ACCOUNT_MEMBERSHIPS,
  SPACE_CONTENTS,
  type AccountContent,
  type SpaceContent,
} from './identity';
import { AccountMembershipsOfMinistries, MinistriesModule } from './ministries';
import { PostgresAccountNotifications } from './notifications';
import { MomentTemplates, MomentTemplatesModule } from './moment-templates';
import { Playlists, PlaylistsModule } from './playlists';
import { RostersModule, Rosters } from './rosters';
import { SetlistsModule, SetlistsOfSpace } from './setlists';
import { SongNotes, SongNotesModule } from './song-notes';

/**
 * Liga as portas que `identity` declara aos módulos que guardam os dados, sem ciclo
 * (ADR-022, ADR-028).
 */
@Global()
@Module({
  imports: [
    DatabaseModule,
    MinistriesModule,
    EventsModule,
    SetlistsModule,
    MomentTemplatesModule,
    PlaylistsModule,
    RostersModule,
    SongNotesModule,
  ],
  providers: [
    PostgresAccountNotifications,
    { provide: ACCOUNT_MEMBERSHIPS, useExisting: AccountMembershipsOfMinistries },
    {
      provide: ACCOUNT_CONTENTS,
      inject: [
        Playlists,
        Rosters,
        EventGuests,
        SongNotes,
        MomentTemplates,
        PostgresAccountNotifications,
      ],
      useFactory: (
        playlists: Playlists,
        rosters: Rosters,
        guests: EventGuests,
        songNotes: SongNotes,
        momentTemplates: MomentTemplates,
        notifications: PostgresAccountNotifications,
      ): AccountContent[] => [
        { erase: (userId) => playlists.eraseOf(userId) },
        { erase: (userId) => rosters.eraseOf(userId) },
        { erase: (userId) => guests.eraseOf(userId) },
        { erase: (userId) => songNotes.eraseOf(userId) },
        { erase: (userId) => momentTemplates.eraseOf(userId) },
        notifications,
      ],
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
