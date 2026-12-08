import { beforeEach, describe, expect, it } from 'vitest';
import { RecordingTransactions, refusalOf } from '../../kernel/application/fakes';
import {
  COORDINATOR,
  CountingCodes,
  InMemoryInvitations,
  InMemoryMemberships,
  MINISTRY,
  MUSICIAN,
  twoMembers,
} from './fakes';
import { Invitations } from './invitations';

const NOW = new Date('2026-12-06T12:00:00.000Z');
const WEEK_MS = 7 * 86_400_000;
const NEWCOMER = 'caio';

describe('Invitations', () => {
  let memberships: InMemoryMemberships;
  let invitations: InMemoryInvitations;
  let useCase: Invitations;

  beforeEach(() => {
    memberships = new InMemoryMemberships(twoMembers());
    invitations = new InMemoryInvitations(NOW);
    useCase = new Invitations({
      memberships,
      invitations,
      codes: new CountingCodes(),
      transactions: new RecordingTransactions(),
    });
  });

  it('gives the code once and keeps only its hash, valid for seven days', async () => {
    const issued = await useCase.issue(COORDINATOR, MINISTRY.id, 'role-music');

    expect(issued.code).toBe('code-1');
    expect(invitations.stored).toEqual([
      expect.objectContaining({
        codeHash: 'hash(code-1)',
        expiresAt: new Date(NOW.getTime() + WEEK_MS).toISOString(),
      }),
    ]);
  });

  it('invites nobody to a personal space', async () => {
    const personal = new Invitations({
      memberships: new InMemoryMemberships(twoMembers(), { ...MINISTRY, kind: 'personal' }),
      invitations,
      codes: new CountingCodes(),
      transactions: new RecordingTransactions(),
    });

    expect(await refusalOf(personal.issue(COORDINATOR, MINISTRY.id, 'role-music'))).toEqual({
      kind: 'conflict',
      code: 'personal_space',
    });
    expect(invitations.stored).toEqual([]);
  });

  it('lets only people who manage members invite', async () => {
    expect(await refusalOf(useCase.issue(MUSICIAN, MINISTRY.id, 'role-music'))).toEqual({
      kind: 'forbidden',
      code: undefined,
    });
  });

  it('invites only to a role of the same ministry', async () => {
    expect(await refusalOf(useCase.issue(COORDINATOR, MINISTRY.id, 'role-elsewhere'))).toEqual({
      kind: 'not-found',
      code: undefined,
    });
  });

  it('admits whoever accepts a valid code, with the role of the invitation', async () => {
    const { code } = await useCase.issue(COORDINATOR, MINISTRY.id, 'role-music');

    expect(await useCase.accept(NEWCOMER, code)).toEqual(MINISTRY);
    expect(memberships.state.members).toContainEqual(
      expect.objectContaining({ userId: NEWCOMER, roleId: 'role-music', status: 'active' }),
    );
  });

  it('accepts each code only once', async () => {
    const { code } = await useCase.issue(COORDINATOR, MINISTRY.id, 'role-music');
    await useCase.accept(NEWCOMER, code);

    expect(await refusalOf(useCase.accept('davi', code))).toEqual({
      kind: 'conflict',
      code: 'used',
    });
  });

  it('refuses a code used by someone else while the ministry was locked', async () => {
    const { id, code } = await useCase.issue(COORDINATOR, MINISTRY.id, 'role-music');
    memberships.onLock = () => invitations.markAccepted(id, 'davi');

    expect(await refusalOf(useCase.accept(NEWCOMER, code))).toEqual({
      kind: 'conflict',
      code: 'used',
    });
    expect(memberships.state.members.map((member) => member.userId)).not.toContain(NEWCOMER);
  });

  it('refuses an expired code', async () => {
    const { code } = await useCase.issue(COORDINATOR, MINISTRY.id, 'role-music');
    invitations.clock = new Date(NOW.getTime() + WEEK_MS);

    expect(await refusalOf(useCase.accept(NEWCOMER, code))).toEqual({
      kind: 'conflict',
      code: 'expired',
    });
  });

  it('answers not found for a code nobody issued', async () => {
    expect(await refusalOf(useCase.accept(NEWCOMER, 'guessed'))).toEqual({
      kind: 'not-found',
      code: undefined,
    });
  });

  it('refuses to revoke an invitation that was already used', async () => {
    const { id, code } = await useCase.issue(COORDINATOR, MINISTRY.id, 'role-music');
    await useCase.accept(NEWCOMER, code);

    expect(await refusalOf(useCase.revoke(COORDINATOR, MINISTRY.id, id))).toEqual({
      kind: 'conflict',
      code: 'used',
    });
  });
});
