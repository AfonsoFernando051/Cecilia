import { interfaceMessages } from '@missa/i18n';
import { Module } from '@nestjs/common';
import { Database, DatabaseModule } from '../database/database';
import {
  InvitationsController,
  MinistriesController,
  PersonalSpaceController,
} from './api/ministries.controller';
import { Invitations } from './application/invitations';
import { Memberships } from './application/memberships';
import { Ministries } from './application/ministries';
import type { MemberRosters } from './application/ports';
import { MinistryAccess } from './application/ministry-access';
import { PostgresAccountMemberships } from './infrastructure/postgres-account-memberships';
import { PostgresInvitations } from './infrastructure/postgres-invitations';
import { PostgresMemberships } from './infrastructure/postgres-memberships';
import { PostgresMinistryActivity } from './infrastructure/postgres-ministry-activity';
import { PostgresMinistries } from './infrastructure/postgres-ministries';
import { RandomInvitationCodes } from './infrastructure/random-invitation-codes';
import { MEMBER_ROSTERS } from './member-rosters.token';

/** Composição do módulo: liga as portas da aplicação aos adaptadores (ADR-018). */
@Module({
  imports: [DatabaseModule],
  controllers: [MinistriesController, InvitationsController, PersonalSpaceController],
  providers: [
    PostgresMinistries,
    PostgresMemberships,
    PostgresInvitations,
    PostgresAccountMemberships,
    PostgresMinistryActivity,
    RandomInvitationCodes,
    {
      provide: Ministries,
      inject: [PostgresMinistries],
      useFactory: (ministries: PostgresMinistries) => {
        const { coordinatorRole, musicianRole, personalSpaceName } = interfaceMessages.server;
        return new Ministries(
          ministries,
          { coordinator: coordinatorRole, musician: musicianRole },
          personalSpaceName,
        );
      },
    },
    {
      provide: Memberships,
      // A escala vem da composição da API (ADR-054).
      inject: [PostgresMemberships, PostgresInvitations, MEMBER_ROSTERS, Database],
      useFactory: (
        memberships: PostgresMemberships,
        invitations: PostgresInvitations,
        rosters: MemberRosters,
        transactions: Database,
      ) => new Memberships({ memberships, invitations, rosters, transactions }),
    },
    {
      provide: Invitations,
      inject: [PostgresMemberships, PostgresInvitations, RandomInvitationCodes, Database],
      useFactory: (
        memberships: PostgresMemberships,
        invitations: PostgresInvitations,
        codes: RandomInvitationCodes,
        transactions: Database,
      ) => new Invitations({ memberships, invitations, codes, transactions }),
    },
    {
      provide: MinistryAccess,
      inject: [PostgresMemberships],
      useFactory: (memberships: PostgresMemberships) => new MinistryAccess(memberships),
    },
  ],
  exports: [MinistryAccess, PostgresAccountMemberships, PostgresMinistryActivity],
})
export class MinistriesModule {}
