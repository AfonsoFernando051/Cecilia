import { fail, ok, type Result } from '../shared/result';

export const CAPABILITIES = [
  'manage_members',
  'manage_events',
  'manage_setlists',
  'publish_setlists',
] as const;

export type Capability = (typeof CAPABILITIES)[number];

/** Capacidade que define um administrador do ministério (BR02). */
export const ADMIN_CAPABILITY: Capability = 'manage_members';

export interface Role {
  readonly id: string;
  readonly name: string;
  readonly capabilities: readonly Capability[];
}

export type MemberStatus = 'active' | 'revoked';

export interface Member {
  readonly id: string;
  readonly userId: string;
  readonly displayName: string;
  readonly roleId: string;
  readonly status: MemberStatus;
}

export interface MembershipState {
  readonly members: readonly Member[];
  readonly roles: readonly Role[];
}

export type MembershipChange =
  | { readonly kind: 'assign-role'; readonly memberId: string; readonly roleId: string }
  | {
      readonly kind: 'set-role-capabilities';
      readonly roleId: string;
      readonly capabilities: readonly Capability[];
    }
  | { readonly kind: 'revoke-member'; readonly memberId: string };

export type MembershipError = 'last-admin' | 'not-found';

/**
 * Verifica uma capacidade do membro. No cliente serve apenas para UX;
 * a decisão de acesso é sempre do servidor.
 */
export function memberCan(
  member: Member | undefined,
  roles: readonly Role[],
  capability: Capability,
): boolean {
  if (member?.status !== 'active') return false;
  const role = roles.find((r) => r.id === member.roleId);
  return role?.capabilities.includes(capability) ?? false;
}

function countAdmins({ members, roles }: MembershipState): number {
  return members.filter((member) => memberCan(member, roles, ADMIN_CAPABILITY)).length;
}

function replaceById<T extends { readonly id: string }>(
  list: readonly T[],
  id: string,
  update: (item: T) => T,
): readonly T[] | null {
  if (!list.some((item) => item.id === id)) return null;
  return list.map((item) => (item.id === id ? update(item) : item));
}

function nextState(state: MembershipState, change: MembershipChange): MembershipState | null {
  switch (change.kind) {
    case 'assign-role': {
      if (!state.roles.some((role) => role.id === change.roleId)) return null;
      const members = replaceById(state.members, change.memberId, (m) => ({
        ...m,
        roleId: change.roleId,
      }));
      return members && { ...state, members };
    }
    case 'set-role-capabilities': {
      const roles = replaceById(state.roles, change.roleId, (r) => ({
        ...r,
        capabilities: [...change.capabilities],
      }));
      return roles && { ...state, roles };
    }
    case 'revoke-member': {
      const members = replaceById(state.members, change.memberId, (m) => ({
        ...m,
        status: 'revoked' as const,
      }));
      return members && { ...state, members };
    }
  }
}

/** Aplica uma mudança de papéis ou membros preservando ao menos um administrador. */
export function applyMembershipChange(
  state: MembershipState,
  change: MembershipChange,
): Result<MembershipState, MembershipError> {
  const next = nextState(state, change);
  if (!next) return fail('not-found');
  if (countAdmins(next) === 0) return fail('last-admin');
  return ok(next);
}

/** Quem continua no ministério sem a conta: membros ativos e quem ainda pode voltar. */
function whoStays(
  { members }: MembershipState,
  userId: string,
  mayReturn: readonly string[],
): readonly Member[] {
  return members.filter(
    (member) =>
      member.userId !== userId && (member.status === 'active' || mayReturn.includes(member.userId)),
  );
}

/**
 * `true` quando a saída da conta deixaria outras pessoas num ministério sem administrador
 * (BR02). Quem é o único membro pode sair: não resta ninguém a administrar. `mayReturn` são as
 * contas com exclusão ainda reversível: podem voltar, mas não administram enquanto isso.
 */
export function leavesOthersWithoutAdmin(
  state: MembershipState,
  userId: string,
  mayReturn: readonly string[] = [],
): boolean {
  const others = {
    roles: state.roles,
    members: state.members.filter((member) => member.userId !== userId),
  };
  const wasAdmin = countAdmins(state) > countAdmins(others);
  return wasAdmin && whoStays(state, userId, mayReturn).length > 0 && countAdmins(others) === 0;
}

export function nobodyElseStays(
  state: MembershipState,
  userId: string,
  mayReturn: readonly string[] = [],
): boolean {
  return whoStays(state, userId, mayReturn).length === 0;
}
