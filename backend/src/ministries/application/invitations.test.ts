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
const HOUR_MS = 3_600_000;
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

  it('gives the code once and keeps only its hash, with no deadline (BR13)', async () => {
    const issued = await useCase.issue(COORDINATOR, MINISTRY.id, 'role-music');

    expect(issued.code).toBe('code-1');
    expect(invitations.stored).toEqual([
      expect.objectContaining({ codeHash: 'hash(code-1)', expiresAt: null }),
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

  it('admits any number of people by the same link, however long after (BR13)', async () => {
    const { code } = await useCase.issue(COORDINATOR, MINISTRY.id, 'role-music');
    await useCase.accept(NEWCOMER, code);
    invitations.clock = new Date('2036-12-06T12:00:00.000Z');

    expect(await useCase.accept('davi', code)).toEqual(MINISTRY);
    expect(memberships.state.members.map((member) => member.userId)).toEqual(
      expect.arrayContaining([NEWCOMER, 'davi']),
    );
  });

  it('keeps the role of who already takes part', async () => {
    const { code } = await useCase.issue(COORDINATOR, MINISTRY.id, 'role-music');

    expect(await useCase.accept(COORDINATOR, code)).toEqual(MINISTRY);
    expect(memberships.state.members).toContainEqual(
      expect.objectContaining({ userId: COORDINATOR, roleId: 'role-coord' }),
    );
  });

  it('refuses a link revoked while the ministry was locked', async () => {
    const { id, code } = await useCase.issue(COORDINATOR, MINISTRY.id, 'role-music');
    memberships.onLock = () => invitations.markRevoked(id);

    expect(await refusalOf(useCase.accept(NEWCOMER, code))).toEqual({
      kind: 'conflict',
      code: 'revoked',
    });
    expect(memberships.state.members.map((member) => member.userId)).not.toContain(NEWCOMER);
  });

  it('keeps the deadline of an invitation created before the group links', async () => {
    const { id, code } = await useCase.issue(COORDINATOR, MINISTRY.id, 'role-music');
    invitations.giveDeadline(id, NOW);

    expect(await refusalOf(useCase.accept(NEWCOMER, code))).toEqual({
      kind: 'conflict',
      code: 'expired',
    });
  });

  it('brings back who was removed only by a link created after that', async () => {
    const old = await useCase.issue(COORDINATOR, MINISTRY.id, 'role-music');
    memberships.remove(MUSICIAN, new Date(NOW.getTime() + HOUR_MS));
    invitations.clock = new Date(NOW.getTime() + 2 * HOUR_MS);
    const fresh = await useCase.issue(COORDINATOR, MINISTRY.id, 'role-music');

    expect(await refusalOf(useCase.accept(MUSICIAN, old.code))).toEqual({
      kind: 'conflict',
      code: 'left',
    });
    expect(await useCase.accept(MUSICIAN, fresh.code)).toEqual(MINISTRY);
  });

  it('answers not found for a code nobody issued', async () => {
    expect(await refusalOf(useCase.accept(NEWCOMER, 'guessed'))).toEqual({
      kind: 'not-found',
      code: undefined,
    });
  });

  it('revokes a link people have already used, and nobody else gets in', async () => {
    const { id, code } = await useCase.issue(COORDINATOR, MINISTRY.id, 'role-music');
    await useCase.accept(NEWCOMER, code);

    expect(await useCase.revoke(COORDINATOR, MINISTRY.id, id)).toMatchObject({
      id,
      status: 'revoked',
    });
    expect(await refusalOf(useCase.accept('davi', code))).toEqual({
      kind: 'conflict',
      code: 'revoked',
    });
  });

  describe('preview (BR49)', () => {
    it('tells the ministry and the role of the link, without joining', async () => {
      const { code } = await useCase.issue(COORDINATOR, MINISTRY.id, 'role-music');

      expect(await useCase.preview(NEWCOMER, code)).toEqual({
        ministry: MINISTRY,
        roleName: 'Músicos',
        alreadyMember: false,
      });
      expect(memberships.state.members.map((member) => member.userId)).not.toContain(NEWCOMER);
    });

    it('says when the person already takes part', async () => {
      const { code } = await useCase.issue(COORDINATOR, MINISTRY.id, 'role-music');

      expect(await useCase.preview(MUSICIAN, code)).toMatchObject({ alreadyMember: true });
    });

    it('refuses what could not be accepted', async () => {
      const { id, code } = await useCase.issue(COORDINATOR, MINISTRY.id, 'role-music');
      memberships.remove(MUSICIAN, new Date(NOW.getTime() + HOUR_MS));

      expect(await refusalOf(useCase.preview(MUSICIAN, code))).toEqual({
        kind: 'conflict',
        code: 'left',
      });
      await useCase.revoke(COORDINATOR, MINISTRY.id, id);
      expect(await refusalOf(useCase.preview(NEWCOMER, code))).toEqual({
        kind: 'conflict',
        code: 'revoked',
      });
      expect(await refusalOf(useCase.preview(NEWCOMER, 'guessed'))).toEqual({
        kind: 'not-found',
        code: undefined,
      });
    });
  });
});
