import {
  ACCOUNT_DELETION_GRACE_DAYS,
  leavesOthersWithoutAdmin,
  leavesPlatformWithoutAdmin,
  nobodyElseStays,
} from '@missa/domain';
import type { User } from '@missa/domain';
import { ApplicationError } from '../../kernel/application/errors';
import type { ErrorLog, Transactions } from '../../kernel/application/ports';
import type { AttemptLimiter } from './attempt-limiter';
import { describeDeliveryFailure } from './delivery-failure';
import type {
  AccountDeletionRepository,
  AccountMemberships,
  Mailer,
  PasswordHasher,
  PasswordResetRepository,
  PlatformRoleRepository,
  SessionRepository,
  SpaceContent,
  AccountContent,
} from './ports';

export interface AccountDeletionsDependencies {
  readonly deletions: AccountDeletionRepository;
  readonly memberships: AccountMemberships;
  readonly platformRoles: Pick<PlatformRoleRepository, 'lockAdminIds'>;
  /** O que a conta guarda por si, como as playlists; sai antes do que está nos espaços. */
  readonly accountContents: readonly AccountContent[];
  /** Na ordem em que podem ser apagados. */
  readonly spaceContents: readonly SpaceContent[];
  readonly sessions: Pick<SessionRepository, 'revokeAllOf'>;
  readonly resets: Pick<PasswordResetRepository, 'discardTokens'>;
  readonly passwords: PasswordHasher;
  readonly attempts: AttemptLimiter;
  readonly mailer: Pick<Mailer, 'sendAccountDeletionNotice'>;
  readonly errors: ErrorLog;
  readonly transactions: Transactions;
}

export interface DeletionRequest {
  readonly password: string | undefined;
  /** IP de quem pede, para o limite de tentativas. */
  readonly address: string;
}

/** Exclusão de conta pedida pela própria pessoa (DEM-020, ADR-022). */
export class AccountDeletions {
  constructor(private readonly deps: AccountDeletionsDependencies) {}

  /** Devolve o fim do prazo em que entrar de novo desfaz o pedido. */
  async request(user: User, { password, address }: DeletionRequest): Promise<Date> {
    await this.confirm(user, password, address);
    const { deletions, sessions, resets, transactions } = this.deps;
    const purgeAfter = await transactions.run(async () => {
      // Antes da própria conta, na mesma ordem em que a troca de papéis trava: sem impasse.
      await this.keepPlatformAdmin(user.id);
      await deletions.lockAccount(user.id);
      await this.leaveMinistries(user.id);
      const purgeAfter = await deletions.schedule(user.id, ACCOUNT_DELETION_GRACE_DAYS);
      // Links antes das sessões, na mesma ordem da troca de senha.
      await resets.discardTokens(user.id);
      await sessions.revokeAllOf(user.id, 'account-deletion');
      return purgeAfter;
    });
    // O pedido já vale: o aviso não segura a resposta. O erro pode conter o endereço.
    void this.notify(user.email).catch((error: unknown) =>
      this.deps.errors.error(describeDeliveryFailure('Account deletion notice failed', error)),
    );
    return purgeAfter;
  }

  private async notify(email: string): Promise<void> {
    const { attempts, mailer } = this.deps;
    if (!(await attempts.allowsDeletionNotice(email))) return;
    await mailer.sendAccountDeletionNotice({ to: email, graceDays: ACCOUNT_DELETION_GRACE_DAYS });
  }

  /**
   * Quem entra de novo desfaz o próprio pedido. `false` quando já é tarde. Chamado dentro da
   * transação que abre a sessão, antes de ela travar a credencial.
   */
  async welcomeBack(userId: string): Promise<boolean> {
    const { deletions, memberships } = this.deps;
    await deletions.lockAccount(userId);
    const outcome = await deletions.cancel(userId);
    if (outcome === 'cancelled') await memberships.restore(userId);
    return outcome !== 'too-late';
  }

  /** Elimina, uma por transação, as contas cujo prazo venceu. Uma falha não segura as outras. */
  async purgeDue(): Promise<void> {
    const { deletions, attempts } = this.deps;
    const failures: unknown[] = [];
    for (const userId of await deletions.dueAccounts()) {
      await this.purge(userId).catch((failure: unknown) => failures.push(failure));
    }
    await attempts.discardExpired();
    if (failures.length > 0) throw failures[0];
  }

  private purge(userId: string): Promise<void> {
    const { deletions, memberships, sessions, transactions } = this.deps;
    return transactions.run(async () => {
      await deletions.lockAccount(userId);
      if (!(await deletions.claimDue(userId))) return;
      await memberships.forget(userId);
      for (const content of this.deps.accountContents) await content.erase(userId);
      await this.erasePersonalSpace(userId);
      await sessions.revokeAllOf(userId, 'account-deletion');
      await deletions.erase(userId);
    });
  }

  /** Ninguém mais tinha acesso ao espaço pessoal: ele sai junto com a conta (ADR-028). */
  private async erasePersonalSpace(userId: string): Promise<void> {
    const { memberships, spaceContents } = this.deps;
    const spaceId = await memberships.personalSpaceOf(userId);
    if (!spaceId) return;
    for (const content of spaceContents) await content.erase(spaceId);
    await memberships.dissolve(spaceId);
  }

  private async keepPlatformAdmin(userId: string): Promise<void> {
    const adminIds = await this.deps.platformRoles.lockAdminIds();
    // Sem administrador nenhum, `every` diria que esta conta é a última.
    const leaving = { userId, role: 'admin', granted: false } as const;
    if (adminIds.includes(userId) && leavesPlatformWithoutAdmin(adminIds, leaving)) {
      throw new ApplicationError('conflict', 'last_platform_administrator');
    }
  }

  private async leaveMinistries(userId: string): Promise<void> {
    const { memberships } = this.deps;
    for (const ministry of await memberships.lockMinistriesOf(userId)) {
      const { id, returningUserIds } = ministry;
      if (leavesOthersWithoutAdmin(ministry, userId, returningUserIds)) {
        throw new ApplicationError('conflict', 'last_administrator');
      }
      // Um convite aceito depois criaria um ministério sem quem o administre.
      if (nobodyElseStays(ministry, userId, returningUserIds)) {
        await memberships.revokePendingInvitations(id);
      }
    }
    await memberships.suspend(userId);
  }

  /** Quem entra por senha a confirma, com o mesmo limite de tentativas do login. */
  private async confirm(user: User, password: string | undefined, address: string) {
    const { deletions, passwords, attempts } = this.deps;
    const storedHash = await deletions.passwordHashOf(user.id);
    if (!storedHash) return;
    await attempts.signIn(address, user.email);
    if (!(await passwords.matches(password ?? '', storedHash))) {
      // 403, e não 401: o app trata 401 como sessão encerrada.
      throw new ApplicationError('forbidden', 'invalid_password');
    }
    await attempts.signedIn(address, user.email);
  }
}
