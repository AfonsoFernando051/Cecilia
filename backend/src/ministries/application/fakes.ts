import { applyMembershipChange, CAPABILITIES } from '@missa/domain';
import type { Invitation, MembershipChange, MembershipState, Ministry } from '@missa/domain';
import type {
  InvitationCodes,
  InvitationFilter,
  InvitationRepository,
  MemberRosters,
  MembershipRepository,
  NewInvitation,
} from './ports';

/**
 * Portas falsas dos ministérios, para testar os casos de uso sem banco (ADR-018). Só os
 * testes as importam.
 */

export const MINISTRY: Ministry = {
  id: 'ministry-1',
  name: 'Ministério de Música',
  kind: 'group',
};
export const COORDINATOR = 'ana';
export const MUSICIAN = 'bia';

/** Um ministério com quem coordena (todas as capacidades) e quem toca (nenhuma). */
export const twoMembers = (): MembershipState => ({
  roles: [
    { id: 'role-coord', name: 'Coordenação', capabilities: [...CAPABILITIES] },
    { id: 'role-music', name: 'Músicos', capabilities: [] },
  ],
  members: [
    {
      id: 'member-1',
      userId: COORDINATOR,
      displayName: 'Ana',
      roleId: 'role-coord',
      status: 'active',
    },
    {
      id: 'member-2',
      userId: MUSICIAN,
      displayName: 'Bia',
      roleId: 'role-music',
      status: 'active',
    },
  ],
});

export class InMemoryMemberships implements MembershipRepository {
  readonly saved: MembershipChange[] = [];
  private readonly removals = new Map<string, string>();
  /** Roda quando alguém trava o ministério, para simular quem chegou antes. */
  onLock: () => Promise<void> = () => Promise.resolve();

  constructor(
    public state: MembershipState,
    private readonly ministry: Ministry = MINISTRY,
  ) {}

  find(ministryId: string): Promise<Ministry | null> {
    return Promise.resolve(ministryId === this.ministry.id ? this.ministry : null);
  }

  async lock(ministryId: string): Promise<Ministry | null> {
    await this.onLock();
    return this.find(ministryId);
  }

  load(): Promise<MembershipState> {
    return Promise.resolve(this.state);
  }

  save(_ministryId: string, change: MembershipChange): Promise<void> {
    const result = applyMembershipChange(this.state, change);
    if (!result.ok) throw new Error('O caso de uso gravou uma mudança recusada pelo domínio.');
    this.state = result.value;
    this.saved.push(change);
    return Promise.resolve();
  }

  /** Remove alguém num instante escolhido pelo teste. */
  remove(userId: string, at: Date): void {
    this.removals.set(userId, at.toISOString());
    this.state = {
      ...this.state,
      members: this.state.members.map((member) =>
        member.userId === userId ? { ...member, status: 'revoked' as const } : member,
      ),
    };
  }

  leftAt(_ministryId: string, userId: string): Promise<string | null> {
    return Promise.resolve(this.removals.get(userId) ?? null);
  }

  admit(_ministryId: string, userId: string, roleId: string): Promise<void> {
    const others = this.state.members.filter((member) => member.userId !== userId);
    const current = this.state.members.find((member) => member.userId === userId);
    const admitted = current?.status === 'active' ? current : undefined;
    this.state = {
      ...this.state,
      members: [
        ...others,
        admitted ?? {
          id: `member-${this.state.members.length + 1}`,
          userId,
          displayName: userId,
          roleId,
          status: 'active',
        },
      ],
    };
    return Promise.resolve();
  }
}

type StoredInvitation = Invitation & { readonly codeHash: string };

/** O convite como sai do banco: o hash do código nunca sai. */
const withoutHash = ({
  id,
  ministryId,
  roleId,
  status,
  createdAt,
  expiresAt,
}: StoredInvitation) => ({
  id,
  ministryId,
  roleId,
  status,
  createdAt,
  expiresAt,
});

export class InMemoryInvitations implements InvitationRepository {
  readonly stored: StoredInvitation[] = [];

  constructor(public clock: Date) {}

  find(filter: InvitationFilter): Promise<Invitation[]> {
    const matches = this.stored.filter((invitation) =>
      'codeHash' in filter
        ? invitation.codeHash === filter.codeHash
        : invitation.ministryId === filter.ministryId &&
          (!('invitationId' in filter) || invitation.id === filter.invitationId),
    );
    return Promise.resolve(matches.map(withoutHash));
  }

  insert(invitation: NewInvitation): Promise<Invitation> {
    const created = {
      id: `invitation-${this.stored.length + 1}`,
      ministryId: invitation.ministryId,
      roleId: invitation.roleId,
      status: 'pending' as const,
      createdAt: this.clock.toISOString(),
      expiresAt: null,
      codeHash: invitation.codeHash,
    };
    this.stored.push(created);
    return Promise.resolve(withoutHash(created));
  }

  markRevoked(invitationId: string): Promise<void> {
    this.update(invitationId, { status: 'revoked' });
    return Promise.resolve();
  }

  /** Como os convites criados antes dos links de grupo, que prometeram um prazo. */
  giveDeadline(invitationId: string, deadline: Date): void {
    this.update(invitationId, { expiresAt: deadline.toISOString() });
  }

  now(): Promise<Date> {
    return Promise.resolve(this.clock);
  }

  private update(invitationId: string, change: Partial<StoredInvitation>) {
    const index = this.stored.findIndex((invitation) => invitation.id === invitationId);
    const current = this.stored[index];
    if (current) this.stored[index] = { ...current, ...change };
  }
}

export class CountingCodes implements InvitationCodes {
  private created = 0;

  create(): string {
    this.created += 1;
    return `code-${this.created}`;
  }

  hash(code: string): string {
    return `hash(${code})`;
  }
}

/** Anota de quem a escala foi apagada, e em que ministério. */
export class RecordingMemberRosters implements MemberRosters {
  readonly discarded: { userId: string; ministryId: string }[] = [];

  discardOf(userId: string, ministryId: string): Promise<void> {
    this.discarded.push({ userId, ministryId });
    return Promise.resolve();
  }
}
