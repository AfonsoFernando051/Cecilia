import { CAPABILITIES } from '@missa/domain';
import { beforeEach, describe, expect, it } from 'vitest';
import { RecordingTransactions, refusalOf } from '../../kernel/application/fakes';
import {
  COORDINATOR,
  InMemoryInvitations,
  InMemoryMemberships,
  RecordingMemberRosters,
  MINISTRY,
  MUSICIAN,
  twoMembers,
} from './fakes';
import { Memberships } from './memberships';

describe('Memberships', () => {
  let memberships: InMemoryMemberships;
  let invitations: InMemoryInvitations;
  let transactions: RecordingTransactions;
  let rosters: RecordingMemberRosters;
  let useCase: Memberships;

  beforeEach(async () => {
    memberships = new InMemoryMemberships(twoMembers());
    invitations = new InMemoryInvitations(new Date('2026-12-06T12:00:00.000Z'));
    await invitations.insert({
      ministryId: MINISTRY.id,
      roleId: 'role-music',
      codeHash: 'hash(code)',
      createdBy: COORDINATOR,
    });
    transactions = new RecordingTransactions();
    rosters = new RecordingMemberRosters();
    useCase = new Memberships({ memberships, invitations, rosters, transactions });
  });

  it('changes nobody and no permission in a personal space', async () => {
    const space = new InMemoryMemberships(twoMembers(), { ...MINISTRY, kind: 'personal' });
    const personal = new Memberships({
      memberships: space,
      invitations,
      rosters,
      transactions,
    });

    for (const change of [
      { kind: 'revoke-member', memberId: 'member-2' },
      { kind: 'set-role-capabilities', roleId: 'role-coord', capabilities: [] },
    ] as const) {
      expect(await refusalOf(personal.change(COORDINATOR, MINISTRY.id, change))).toEqual({
        kind: 'conflict',
        code: 'personal_space',
      });
    }
    expect(space.saved).toEqual([]);
  });

  it('keeps at least one administrator', async () => {
    const leaving = { kind: 'revoke-member', memberId: 'member-1' } as const;

    expect(await refusalOf(useCase.change(COORDINATOR, MINISTRY.id, leaving))).toEqual({
      kind: 'conflict',
      code: 'last-admin',
    });
    expect(memberships.saved).toEqual([]);
  });

  it('takes who leaves off the rosters of the ministry, and nobody else (BR59)', async () => {
    const promote = { kind: 'assign-role', memberId: 'member-2', roleId: 'role-coord' } as const;
    await useCase.change(COORDINATOR, MINISTRY.id, promote);
    expect(rosters.discarded).toEqual([]);

    await useCase.change(COORDINATOR, MINISTRY.id, { kind: 'revoke-member', memberId: 'member-2' });

    expect(rosters.discarded).toEqual([{ userId: MUSICIAN, ministryId: MINISTRY.id }]);
  });

  it('answers not found for a member who is not in the ministry', async () => {
    const stranger = { kind: 'revoke-member', memberId: 'member-elsewhere' } as const;

    expect(await refusalOf(useCase.change(COORDINATOR, MINISTRY.id, stranger))).toEqual({
      kind: 'not-found',
      code: undefined,
    });
  });

  it('lets only people who manage members change them', async () => {
    const promote = { kind: 'assign-role', memberId: 'member-2', roleId: 'role-coord' } as const;

    expect(await refusalOf(useCase.change(MUSICIAN, MINISTRY.id, promote))).toEqual({
      kind: 'forbidden',
      code: undefined,
    });
  });

  it('answers whoever just left with the result, without invitations or capabilities', async () => {
    await useCase.change(COORDINATOR, MINISTRY.id, {
      kind: 'assign-role',
      memberId: 'member-2',
      roleId: 'role-coord',
    });

    const after = await useCase.change(COORDINATOR, MINISTRY.id, {
      kind: 'revoke-member',
      memberId: 'member-1',
    });

    expect(after).toMatchObject({ invitations: [], myCapabilities: [] });
    expect(transactions.committed).toBe(2);
  });

  describe('leave (BR87)', () => {
    it('takes out of the ministry and of its rosters whoever asks, with no permission', async () => {
      await useCase.leave(MUSICIAN, MINISTRY.id);

      expect(memberships.saved).toEqual([{ kind: 'revoke-member', memberId: 'member-2' }]);
      expect(rosters.discarded).toEqual([{ userId: MUSICIAN, ministryId: MINISTRY.id }]);
      expect(transactions.committed).toBe(1);
    });

    it('keeps the last administrator (BR02)', async () => {
      expect(await refusalOf(useCase.leave(COORDINATOR, MINISTRY.id))).toEqual({
        kind: 'conflict',
        code: 'last-admin',
      });
      expect(memberships.saved).toEqual([]);
      expect(rosters.discarded).toEqual([]);
    });

    it('refuses whoever does not take part, also after leaving once', async () => {
      await useCase.leave(MUSICIAN, MINISTRY.id);

      for (const userId of ['outsider', MUSICIAN]) {
        expect(await refusalOf(useCase.leave(userId, MINISTRY.id))).toEqual({
          kind: 'forbidden',
          code: undefined,
        });
      }
    });

    it('answers not found for a ministry that does not exist', async () => {
      expect(await refusalOf(useCase.leave(MUSICIAN, 'ministry-elsewhere'))).toEqual({
        kind: 'not-found',
        code: undefined,
      });
    });

    it('does not take the owner out of the personal space (ADR-028)', async () => {
      const space = new InMemoryMemberships(twoMembers(), { ...MINISTRY, kind: 'personal' });
      const personal = new Memberships({
        memberships: space,
        invitations,
        rosters,
        transactions,
      });

      expect(await refusalOf(personal.leave(MUSICIAN, MINISTRY.id))).toEqual({
        kind: 'conflict',
        code: 'personal_space',
      });
      expect(space.saved).toEqual([]);
    });
  });

  it('shows invitations only to people who manage members', async () => {
    const forCoordinator = await useCase.detail(COORDINATOR, MINISTRY.id);
    const forMusician = await useCase.detail(MUSICIAN, MINISTRY.id);

    expect(forCoordinator.invitations).toHaveLength(1);
    expect(forCoordinator.myCapabilities).toEqual([...CAPABILITIES]);
    expect(forMusician).toMatchObject({ invitations: [], myCapabilities: [] });
  });

  it('shows the ministry only to its active members', async () => {
    expect(await refusalOf(useCase.detail('outsider', MINISTRY.id))).toEqual({
      kind: 'forbidden',
      code: undefined,
    });
  });
});
