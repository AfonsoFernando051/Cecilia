import type { MinistrySummary } from '@missa/api-client';
import type {
  Capability,
  Invitation,
  MembershipChange,
  MembershipState,
  Ministry,
} from '@missa/domain';

export interface NewMinistry {
  readonly name: string;
  readonly createdBy: string;
  /** Papel de quem cria o ministério, com as capacidades indicadas. */
  readonly coordinatorRole: string;
  readonly coordinatorCapabilities: readonly Capability[];
  /** Segundo papel, sem capacidades. */
  readonly musicianRole: string;
}

/** O espaço pessoal tem só o papel de quem o abre. */
export type NewPersonalSpace = Omit<NewMinistry, 'musicianRole'>;

export interface MinistryRepository {
  /** Ministério, papéis, permissões e a associação de quem cria, gravados juntos. */
  create(ministry: NewMinistry): Promise<Ministry>;
  /** Cria o espaço pessoal da conta ou devolve o que já existe, também com pedidos simultâneos. */
  findOrCreatePersonalSpace(space: NewPersonalSpace): Promise<Ministry>;
  /** Os ministérios em que a conta participa, com o papel e as capacidades dela. */
  summariesOf(userId: string): Promise<MinistrySummary[]>;
}

export interface MembershipRepository {
  find(ministryId: string): Promise<Ministry | null>;
  /**
   * Trava o ministério até o fim da transação. Mudanças simultâneas de membros e convites
   * entram em fila, e quem chega depois enxerga o que já foi gravado (BR02, BR13).
   */
  lock(ministryId: string): Promise<Ministry | null>;
  /** Com userId, limita os membros à conta consultada e preserva os papéis do ministério. */
  load(ministryId: string, userId?: string): Promise<MembershipState>;
  /** Grava uma mudança já aprovada pelas regras do domínio. */
  save(ministryId: string, change: MembershipChange): Promise<void>;
  /** Quando a pessoa foi removida, pelo mesmo relógio dos convites; `null` se não foi (BR13). */
  leftAt(ministryId: string, userId: string): Promise<string | null>;
  /** Quem já participa mantém o papel; quem saiu volta com o papel indicado. */
  admit(ministryId: string, userId: string, roleId: string): Promise<void>;
}

/** O que este módulo precisa da escala quando alguém sai do ministério (BR59). */
export interface MemberRosters {
  /** Tira a pessoa da escala de todos os eventos do ministério, com a resposta e o motivo. */
  discardOf(userId: string, ministryId: string): Promise<void>;
}

export type InvitationFilter =
  | { readonly ministryId: string }
  | { readonly ministryId: string; readonly invitationId: string }
  | { readonly codeHash: string };

export interface NewInvitation {
  readonly ministryId: string;
  readonly roleId: string;
  readonly codeHash: string;
  readonly createdBy: string;
}

export interface InvitationRepository {
  /** Mais antigos primeiro. O hash do código nunca sai do banco. */
  find(filter: InvitationFilter): Promise<Invitation[]>;
  insert(invitation: NewInvitation): Promise<Invitation>;
  markRevoked(invitationId: string): Promise<void>;
  /** O relógio de quem grava os instantes dos convites. */
  now(): Promise<Date>;
}

/** Códigos de convite. Têm alta entropia, então um hash rápido basta para não guardá-los (BR13). */
export interface InvitationCodes {
  create(): string;
  hash(code: string): string;
}
