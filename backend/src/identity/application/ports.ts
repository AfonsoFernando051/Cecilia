import type { MembershipState, PlatformRole, RefreshState, User } from '@missa/domain';

export interface AccountNameRepository {
  displayNames(userIds: readonly string[]): Promise<Map<string, string>>;
}

export interface NewAccount {
  readonly displayName: string;
  readonly email: string;
}

/** Identidade de um emissor externo, como o `sub` do Google. */
export interface ExternalIdentity {
  readonly issuer: string;
  readonly subject: string;
}

export type GoogleLinkOutcome = 'linked' | 'subject-taken' | 'account-linked';

/** Os meios com que a conta consegue entrar. */
export interface SignInMethods {
  readonly password: boolean;
  readonly google: boolean;
}

export interface Credential {
  readonly user: User;
  /** `null` numa conta vinculada que ainda não definiu senha. */
  readonly passwordHash: string | null;
}

export interface AccountRepository {
  /** Conta criada pelo cadastro próprio, sem emissor externo. */
  insert(account: NewAccount): Promise<User>;
  /**
   * `false` quando o e-mail já tem credencial, inclusive por um cadastro simultâneo.
   * `passwordHash` é `null` numa conta que não entra por senha.
   */
  insertCredential(userId: string, email: string, passwordHash: string | null): Promise<boolean>;
  /** A conta a que a conta Google (pelo `sub`) está vinculada, seja qual for a origem dela. */
  findOfGoogleSubject(subject: string): Promise<User | null>;
  /** `null` quando a identidade já tem conta, inclusive por um acesso simultâneo. */
  insertOfIdentity(identity: ExternalIdentity, account: NewAccount): Promise<User | null>;
  /**
   * Vincula a conta Google à conta, sem trocar um vínculo que já exista. Uma conta tem uma
   * conta Google, e uma conta Google serve a uma conta.
   */
  linkGoogle(userId: string, subject: string): Promise<GoogleLinkOutcome>;
  /**
   * Segura o vínculo até o fim da transação. `false` se ele não existe mais: uma redefinição de
   * senha pode tê-lo desfeito enquanto a entrada era conferida.
   */
  lockGoogleLink(userId: string, subject: string): Promise<boolean>;
  /**
   * Desfaz o vínculo acrescentado a uma conta que já existia. O do Google com que a conta nasceu
   * (`issuer`) fica: é ele que prova quem é o dono dela.
   */
  dropAddedGoogleLink(userId: string, issuer: string): Promise<void>;
  signInMethodsOf(userId: string): Promise<SignInMethods>;
  /** Inclui contas antigas sem credencial, que guardam o e-mail como foi recebido. */
  isEmailOfAnotherAccount(email: string, userId: string): Promise<boolean>;
  findCredential(email: string): Promise<Credential | null>;
  /**
   * Segura a credencial até o fim da transação, desde que a senha continue a mesma. Uma
   * redefinição em andamento faz esperar e depois recusar.
   */
  lockUnchangedPassword(userId: string, passwordHash: string): Promise<boolean>;
  /**
   * Grava a senha da credencial que ainda não tem senha, a de uma conta criada pelo Google
   * (ADR-038). `false` quando ela já tem uma, inclusive por um pedido simultâneo.
   */
  setFirstPassword(userId: string, passwordHash: string): Promise<boolean>;
}

export type CancelOutcome = 'nothing-pending' | 'cancelled' | 'too-late';

export interface AccountDeletionRepository {
  /** `null` numa conta que não entra por senha. */
  passwordHashOf(userId: string): Promise<string | null>;
  /**
   * Trava a conta até o fim da transação. Pedido, entrada e eliminação a travam antes de
   * qualquer outra coisa, para um nunca passar no meio do outro.
   */
  lockAccount(userId: string): Promise<void>;
  /** Registra o pedido e devolve o fim do prazo; um pedido repetido mantém o prazo. */
  schedule(userId: string, graceDays: number): Promise<Date>;
  /** Desfaz um pedido ainda no prazo. */
  cancel(userId: string): Promise<CancelOutcome>;
  /** Contas com o prazo vencido, ainda por eliminar. */
  dueAccounts(): Promise<string[]>;
  /** `false` se a conta já não está por eliminar. */
  claimDue(userId: string): Promise<boolean>;
  /** Apaga os dados pessoais, deixando o registro vazio a que a autoria aponta. */
  erase(userId: string): Promise<void>;
}

export interface MinistryOfAccount extends MembershipState {
  readonly id: string;
  /** Quem saiu por um pedido de exclusão que ainda pode ser desfeito. */
  readonly returningUserIds: readonly string[];
}

/** Os vínculos da conta com ministérios, de que o módulo `ministries` cuida. */
export interface AccountMemberships {
  /**
   * Os ministérios em que a conta participa, travados até o fim da transação, como numa
   * mudança de membros (BR02).
   */
  lockMinistriesOf(userId: string): Promise<MinistryOfAccount[]>;
  /** Tira a conta dos ministérios, lembrando de onde, para ela poder voltar. */
  suspend(userId: string): Promise<void>;
  /** Devolve os vínculos suspensos que ninguém removeu enquanto isso. */
  restore(userId: string): Promise<void>;
  /** A conta não volta mais. */
  forget(userId: string): Promise<void>;
  revokePendingInvitations(ministryId: string): Promise<void>;
  /** O espaço pessoal da conta, travado até o fim da transação (ADR-028). */
  personalSpaceOf(userId: string): Promise<string | null>;
  /** Apaga o ministério com papéis e vínculos. O conteúdo dele precisa ter saído antes. */
  dissolve(ministryId: string): Promise<void>;
}

/** O que um módulo guarda em nome da conta, fora de qualquer ministério: sai com ela (ADR-037). */
export interface AccountContent {
  erase(userId: string): Promise<void>;
}

/** O que um módulo guarda dentro de um espaço pessoal. */
export interface SpaceContent {
  erase(spaceId: string): Promise<void>;
}

export interface SessionClaims {
  readonly userId: string;
  readonly sessionId: string;
}

export interface ActiveSession {
  /** A sessão em uso, a que o aparelho inscrito nos avisos pertence (ADR-044). */
  readonly sessionId: string;
  readonly user: User;
  readonly csrfHash: string | null;
}

export interface PresentedSecret extends RefreshState, SessionClaims {
  /** Relógio do banco, o mesmo que gravou os instantes comparados. */
  readonly now: Date;
  /** A sessão foi encerrada por um pedido de exclusão que continua valendo. */
  readonly accountDeleted: boolean;
}

export interface SessionOfSecret {
  readonly sessionId: string;
  readonly csrfHash: string | null;
}

export type RevocationReason = 'logout' | 'reuse' | 'password-reset' | 'account-deletion';

export interface SessionRepository {
  /** Abre a sessão com o prazo de inatividade e devolve o ID dela. */
  insert(userId: string, csrfHash: string | null): Promise<string>;
  insertRefreshToken(sessionId: string, tokenHash: string): Promise<void>;
  /** A conta da sessão, enquanto ela não foi encerrada nem venceu. */
  findActive(claims: SessionClaims): Promise<ActiveSession | null>;
  /**
   * Trava a sessão dona do segredo, para que renovações simultâneas entrem em fila, e só
   * então lê se o segredo já foi usado.
   */
  lockOfSecret(tokenHash: string): Promise<PresentedSecret | null>;
  /** Marca o segredo como trocado, grava o sucessor e reinicia o prazo de inatividade. */
  replaceSecret(sessionId: string, tokenHash: string, successorHash: string): Promise<void>;
  revoke(sessionId: string, reason: RevocationReason): Promise<void>;
  revokeAllOf(userId: string, reason: RevocationReason): Promise<void>;
  /** A sessão a que um segredo de renovação pertence, mesmo já encerrada. */
  findOfSecret(tokenHash: string): Promise<SessionOfSecret | null>;
}

export interface PasswordResetRepository {
  /** Segura a credencial para que pedidos simultâneos não deixem dois links válidos. */
  lockAccountByEmail(email: string): Promise<string | null>;
  insertToken(userId: string, tokenHash: string): Promise<void>;
  discardTokens(userId: string): Promise<void>;
  isUsable(tokenHash: string): Promise<boolean>;
  /** Marca o token como usado num só comando: de duas confirmações, uma o encontra livre. */
  consume(tokenHash: string): Promise<string | null>;
  updatePassword(userId: string, passwordHash: string): Promise<void>;
}

export interface AttemptCount {
  readonly attempts: number;
  /** Segundos até a janela recomeçar. */
  readonly retryAfterSeconds: number;
}

/** Contadores por janela, que valem após reiniciar e entre instâncias. */
export interface AttemptCounter {
  count(key: readonly string[], windowSeconds: number): Promise<AttemptCount | null>;
  forget(key: readonly string[]): Promise<void>;
  /** Apaga contagens cuja janela começou há mais de `seconds`. */
  discardOlderThan(seconds: number): Promise<void>;
}

export interface PasswordHasher {
  hash(password: string): Promise<string>;
  /** Sem conta, faz o mesmo trabalho: o tempo de resposta não revela se ela existe. */
  matches(password: string, storedHash: string | undefined): Promise<boolean>;
}

/** Tokens de acesso curtos, assinados e conferidos pela própria API (ADR-009). */
export interface AccessTokens {
  issue(claims: SessionClaims): Promise<string>;
  /** `null` para qualquer token que não foi emitido por esta API ou já venceu. */
  verify(token: string): Promise<SessionClaims | null>;
}

export interface GoogleProfile {
  /** `sub`: identifica a conta do Google; o e-mail pode mudar. */
  readonly subject: string;
  readonly email: string;
  readonly displayName: string;
}

/**
 * Confere o token de identidade que o app recebeu do Google (ADR-012). Recusa token
 * inválido como `unauthenticated` e falta de configuração ou de chaves como `unavailable`.
 */
export interface GoogleIdentities {
  verify(idToken: string): Promise<GoogleProfile>;
}

/** Segredos opacos de 256 bits para renovação, CSRF e redefinição de senha. */
export interface Secrets {
  create(): string;
  /** Com essa entropia, um hash rápido basta para não guardar o segredo. */
  hash(secret: string): string;
}

export interface PasswordResetMessage {
  readonly to: string;
  readonly link: string;
  readonly minutes: number;
}

export interface AccountDeletionNotice {
  readonly to: string;
  /** Prazo, em dias, para desistir do pedido. */
  readonly graceDays: number;
}

/** As contas criadas num dia, para quem administra a plataforma (BR85). */
export interface SignupDigestEmail {
  readonly to: string;
  /** AAAA-MM-DD. */
  readonly day: string;
  /** Já abreviados; vazio quando o nome não tem letras. */
  readonly names: readonly string[];
}

export interface Mailer {
  sendPasswordReset(message: PasswordResetMessage): Promise<void>;
  sendAccountDeletionNotice(notice: AccountDeletionNotice): Promise<void>;
  sendSignupDigest(digest: SignupDigestEmail): Promise<void>;
}

export interface PlatformRoleRecord {
  readonly actorId: string;
  readonly targetId: string;
  readonly role: PlatformRole;
  readonly granted: boolean;
}

/**
 * Os papéis globais das contas (BR24). Contas excluídas ou aguardando exclusão não aparecem
 * nem contam como administradoras.
 */
export interface PlatformRoleRepository {
  /** Quem administra, travado até o fim da transação. */
  lockAdminIds(): Promise<string[]>;
  findManageable(userId: string): Promise<User | null>;
  setRole(userId: string, role: PlatformRole, granted: boolean): Promise<User>;
  record(change: PlatformRoleRecord): Promise<void>;
  /**
   * `sought` vem sem caixa nem acentos. Quem tem algum papel vem primeiro; dentro de cada
   * grupo, em ordem de nome.
   */
  search(sought: string, limit: number, offset: number): Promise<{ items: User[]; total: number }>;
}
