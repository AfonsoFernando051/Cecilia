import { describe, expect, it } from 'vitest';
import {
  applyMembershipChange,
  leavesOthersWithoutAdmin,
  memberCan,
  nobodyElseStays,
  type Member,
  type Role,
} from './permissions';

const roles: Role[] = [
  {
    id: 'coordinator',
    name: 'Coordenação',
    capabilities: ['manage_members', 'manage_events', 'manage_setlists', 'publish_setlists'],
  },
  { id: 'musician', name: 'Músicos', capabilities: [] },
];

const ana: Member = {
  id: 'm1',
  userId: 'u1',
  displayName: 'Ana',
  roleId: 'coordinator',
  status: 'active',
};
const bruno: Member = {
  id: 'm2',
  userId: 'u2',
  displayName: 'Bruno',
  roleId: 'musician',
  status: 'active',
};
const members: Member[] = [ana, bruno];

describe('memberCan', () => {
  it('grants the capabilities of the member role', () => {
    expect(memberCan(ana, roles, 'publish_setlists')).toBe(true);
    expect(memberCan(bruno, roles, 'publish_setlists')).toBe(false);
  });

  it('denies everything to revoked members', () => {
    const revoked: Member = { ...ana, status: 'revoked' };
    expect(memberCan(revoked, roles, 'manage_events')).toBe(false);
  });

  it('denies when the member or the role is unknown', () => {
    expect(memberCan(undefined, roles, 'manage_events')).toBe(false);
    expect(memberCan({ ...ana, roleId: 'missing' }, roles, 'manage_events')).toBe(false);
  });
});

describe('applyMembershipChange', () => {
  it('assigns another role to a member', () => {
    const result = applyMembershipChange(
      { members, roles },
      { kind: 'assign-role', memberId: 'm2', roleId: 'coordinator' },
    );

    expect(result.ok && result.value.members.find((m) => m.id === 'm2')?.roleId).toBe(
      'coordinator',
    );
  });

  it('updates the capabilities of a role', () => {
    const result = applyMembershipChange(
      { members, roles },
      { kind: 'set-role-capabilities', roleId: 'musician', capabilities: ['manage_setlists'] },
    );

    expect(result.ok && result.value.roles.find((r) => r.id === 'musician')?.capabilities).toEqual([
      'manage_setlists',
    ]);
  });

  it('revokes a member', () => {
    const result = applyMembershipChange(
      { members, roles },
      { kind: 'revoke-member', memberId: 'm2' },
    );

    expect(result.ok && result.value.members.find((m) => m.id === 'm2')?.status).toBe('revoked');
  });

  it.each([
    { kind: 'assign-role', memberId: 'm1', roleId: 'musician' },
    { kind: 'revoke-member', memberId: 'm1' },
    { kind: 'set-role-capabilities', roleId: 'coordinator', capabilities: ['manage_events'] },
  ] as const)('refuses a change that leaves no administrator: $kind', (change) => {
    expect(applyMembershipChange({ members, roles }, change)).toEqual({
      ok: false,
      error: 'last-admin',
    });
  });

  it('allows demoting an administrator when another one remains', () => {
    const twoAdmins = members.map((m) => ({ ...m, roleId: 'coordinator' }));

    const result = applyMembershipChange(
      { members: twoAdmins, roles },
      { kind: 'assign-role', memberId: 'm1', roleId: 'musician' },
    );

    expect(result.ok).toBe(true);
  });

  it('reports unknown members and roles', () => {
    expect(
      applyMembershipChange({ members, roles }, { kind: 'revoke-member', memberId: 'nobody' }),
    ).toEqual({ ok: false, error: 'not-found' });
    expect(
      applyMembershipChange(
        { members, roles },
        { kind: 'assign-role', memberId: 'm2', roleId: 'x' },
      ),
    ).toEqual({ ok: false, error: 'not-found' });
  });

  it('does not mutate the input', () => {
    const snapshot = JSON.stringify({ members, roles });
    applyMembershipChange({ members, roles }, { kind: 'revoke-member', memberId: 'm2' });
    expect(JSON.stringify({ members, roles })).toBe(snapshot);
  });
});

describe('leavesOthersWithoutAdmin (BR02, when an account is deleted)', () => {
  const state = { members, roles };

  it('holds the only administrator while others stay in the ministry', () => {
    expect(leavesOthersWithoutAdmin(state, ana.userId)).toBe(true);
  });

  it('lets someone who is not an administrator leave', () => {
    expect(leavesOthersWithoutAdmin(state, bruno.userId)).toBe(false);
  });

  it('lets an administrator leave when another one stays', () => {
    const two = { roles, members: [ana, { ...bruno, roleId: 'coordinator' }] };
    expect(leavesOthersWithoutAdmin(two, ana.userId)).toBe(false);
  });

  it('lets the only member leave, since nobody is left without an administrator', () => {
    expect(leavesOthersWithoutAdmin({ roles, members: [ana] }, ana.userId)).toBe(false);
  });

  it('does not count revoked members as people who stay', () => {
    const gone = { roles, members: [ana, { ...bruno, status: 'revoked' as const }] };
    expect(leavesOthersWithoutAdmin(gone, ana.userId)).toBe(false);
  });

  it('does not count a revoked administrator as the one who stays', () => {
    const revokedAdmin = {
      ...bruno,
      id: 'm3',
      userId: 'u3',
      roleId: 'coordinator',
      status: 'revoked' as const,
    };
    expect(
      leavesOthersWithoutAdmin({ roles, members: [ana, bruno, revokedAdmin] }, ana.userId),
    ).toBe(true);
  });
});

describe('people who can still come back (ADR-022)', () => {
  const away = { ...bruno, status: 'revoked' as const };

  it('count as staying, so the only administrator is held', () => {
    expect(leavesOthersWithoutAdmin({ roles, members: [ana, away] }, ana.userId, ['u2'])).toBe(
      true,
    );
  });

  it('do not count as the administrator who stays', () => {
    const adminAway = { ...away, roleId: 'coordinator' };
    const carla = { ...bruno, id: 'm3', userId: 'u3' };

    expect(
      leavesOthersWithoutAdmin({ roles, members: [ana, adminAway, carla] }, ana.userId, ['u2']),
    ).toBe(true);
  });

  it('keep the ministry from being considered empty', () => {
    const state = { roles, members: [ana, away] };

    expect(nobodyElseStays(state, ana.userId, ['u2'])).toBe(false);
    expect(nobodyElseStays(state, ana.userId)).toBe(true);
    expect(nobodyElseStays({ roles, members }, ana.userId)).toBe(false);
  });
});
