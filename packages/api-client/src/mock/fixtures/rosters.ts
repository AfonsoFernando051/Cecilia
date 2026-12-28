import type { RosterEntry } from '@missa/domain';
import { MOCK_IDS } from './ids';

const { events, users } = MOCK_IDS;

/** Uma linha da escala no "servidor", sem o nome: ele vem de quem participa hoje. */
export interface StoredRosterEntry extends Omit<RosterEntry, 'displayName'> {
  readonly assignedBy: string;
}

export const rosterFixtures: readonly {
  readonly eventId: string;
  readonly entries: readonly StoredRosterEntry[];
}[] = [
  {
    eventId: events.sundayMass,
    entries: [
      {
        userId: users.ana,
        functions: ['voice'],
        customFunctions: [],
        answer: 'going',
        reason: null,
        assignedBy: users.ana,
      },
      {
        userId: users.bruno,
        functions: ['guitar'],
        customFunctions: [],
        answer: 'pending',
        reason: null,
        assignedBy: users.ana,
      },
      {
        userId: users.carla,
        functions: ['keyboard'],
        customFunctions: [],
        answer: 'not_going',
        reason: 'Estarei viajando.',
        assignedBy: users.ana,
      },
    ],
  },
];
