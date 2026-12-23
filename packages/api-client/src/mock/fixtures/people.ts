import type { Invitation, Member, Ministry, Role, User } from '@missa/domain';
import { MOCK_IDS } from './ids';

const { users, ministries, roles, members } = MOCK_IDS;

export const userFixtures: readonly User[] = [
  {
    id: users.ana,
    displayName: 'Ana Ribeiro',
    email: 'ana@exemplo.invalid',
    isModerator: false,
    isAdmin: false,
  },
  {
    id: users.bruno,
    displayName: 'Bruno Lima',
    email: 'bruno@exemplo.invalid',
    isModerator: false,
    isAdmin: false,
  },
  {
    id: users.carla,
    displayName: 'Carla Souza',
    email: 'carla@exemplo.invalid',
    isModerator: true,
    isAdmin: true,
  },
];

export const ministryFixtures: readonly Ministry[] = [
  {
    id: ministries.parish,
    name: 'Ministério de Música Exemplo',
    kind: 'group',
  },
  {
    id: ministries.youth,
    name: 'Coral Jovem Exemplo',
    kind: 'group',
  },
];

export interface MinistryMembership {
  readonly ministryId: string;
  readonly roles: readonly Role[];
  readonly members: readonly Member[];
  readonly invitations: readonly Invitation[];
}

export const membershipFixtures: readonly MinistryMembership[] = [
  {
    ministryId: ministries.parish,
    roles: [
      {
        id: roles.parishCoordination,
        name: 'Coordenação',
        capabilities: ['manage_members', 'manage_events', 'manage_setlists', 'publish_setlists'],
      },
      { id: roles.parishVocal, name: 'Vocal', capabilities: ['manage_setlists'] },
      { id: roles.parishMusicians, name: 'Músicos', capabilities: [] },
    ],
    members: [
      {
        id: members.ana,
        userId: users.ana,
        displayName: 'Ana Ribeiro',
        roleId: roles.parishCoordination,
        status: 'active',
      },
      {
        id: members.bruno,
        userId: users.bruno,
        displayName: 'Bruno Lima',
        roleId: roles.parishMusicians,
        status: 'active',
      },
      {
        id: members.carla,
        userId: users.carla,
        displayName: 'Carla Souza',
        roleId: roles.parishVocal,
        status: 'active',
      },
    ],
    invitations: [
      {
        id: 'invitation-pending',
        ministryId: ministries.parish,
        roleId: roles.parishMusicians,
        status: 'pending',
        createdAt: '2026-11-10T12:00:00.000Z',
        expiresAt: null,
      },
      {
        id: 'invitation-expired',
        ministryId: ministries.parish,
        roleId: roles.parishMusicians,
        status: 'pending',
        // De quando o convite tinha prazo e servia uma vez.
        createdAt: '2026-11-13T12:00:00.000Z',
        expiresAt: '2026-11-20T12:00:00.000Z',
      },
      {
        id: 'invitation-revoked',
        ministryId: ministries.parish,
        roleId: roles.parishVocal,
        status: 'revoked',
        createdAt: '2026-11-12T12:00:00.000Z',
        expiresAt: null,
      },
    ],
  },
  {
    ministryId: ministries.youth,
    roles: [
      {
        id: roles.youthCoordination,
        name: 'Coordenação',
        capabilities: ['manage_members', 'manage_events', 'manage_setlists', 'publish_setlists'],
      },
      { id: roles.youthMusicians, name: 'Músicos', capabilities: [] },
    ],
    members: [
      {
        id: members.carlaYouth,
        userId: users.carla,
        displayName: 'Carla Souza',
        roleId: roles.youthCoordination,
        status: 'active',
      },
      {
        id: members.anaYouth,
        userId: users.ana,
        displayName: 'Ana Ribeiro',
        roleId: roles.youthMusicians,
        status: 'active',
      },
    ],
    invitations: [],
  },
];
