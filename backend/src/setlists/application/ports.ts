import type {
  Capability,
  MinistryEvent,
  SetlistDraft,
  SetlistRevision,
  SetlistVersionReference,
} from '@missa/domain';

export interface StoredDraft {
  readonly draftVersion: number;
  readonly draft: SetlistDraft;
}

/**
 * O repertório é um só para todas as datas do evento (BR39): `setlistId` é o id da primeira, como
 * `seriesIdOf` o dá.
 */
export interface SetlistRepository {
  /** Cria o repertório no primeiro acesso, trava-o até o fim da transação e devolve a versão. */
  lock(setlistId: string): Promise<number>;
  /** O rascunho e sua versão; os itens só para quem edita (US03). */
  readDraft(setlistId: string, canEdit: boolean): Promise<StoredDraft>;
  readState(
    setlistId: string,
    canEdit: boolean,
  ): Promise<StoredDraft & { readonly published: SetlistRevision | null }>;
  draft(setlistId: string): Promise<SetlistDraft>;
  /** Troca o rascunho e avança a versão dele. */
  replaceDraft(setlistId: string, draft: SetlistDraft): Promise<void>;
  latestRevision(setlistId: string): Promise<SetlistRevision | null>;
  wasPublished(setlistId: string, idempotencyKey: string): Promise<boolean>;
  insertRevision(
    setlistId: string,
    revision: SetlistRevision,
    idempotencyKey: string,
  ): Promise<void>;
  /** As publicações deixam de dizer o tipo dos momentos, que passa a ser o do evento (BR77). */
  dropPublishedMomentsType(setlistId: string): Promise<void>;
}

/** O que este módulo precisa dos eventos: o evento, para quem participa do ministério dele. */
export interface EventLookup {
  get(userId: string, eventId: string, lock?: 'read' | 'write'): Promise<MinistryEvent>;
  /** Para ler o que foi publicado: também abre para quem foi convidado a tocar (BR62). */
  open(
    userId: string,
    eventId: string,
    lock?: 'read',
  ): Promise<{ readonly event: MinistryEvent; readonly guest: boolean }>;
}

/** O que este módulo precisa dos ministérios (RNF01, BR03). */
export interface MinistryAuthorization {
  requireCapability(userId: string, ministryId: string, capability: Capability): Promise<void>;
  capabilitiesOf(userId: string, ministryId: string): Promise<Capability[]>;
}

/** O que este módulo precisa do catálogo: a situação e as concessões das versões citadas. */
export interface CatalogVersions {
  versions(versionIds: readonly string[]): Promise<Map<string, SetlistVersionReference>>;
}

/** Um link de repertório ativo (BR40, ADR-041). O código só existe como hash no banco. */
export interface StoredShare {
  readonly eventId: string;
  /** O ministério que compartilhou: se o evento muda de ministério, o link para. */
  readonly ministryId: string;
  /** ISO 8601 (UTC). */
  readonly createdAt: string;
}

export interface NewShare extends StoredShare {
  readonly id: string;
  readonly codeHash: string;
  readonly createdBy: string;
}

export interface SetlistShareRepository {
  /** Os links ativos do evento, do mais antigo ao mais recente. */
  ofEvent(eventId: string): Promise<StoredShare[]>;
  insert(share: NewShare): Promise<void>;
  removeAll(eventId: string): Promise<void>;
  byCodeHash(codeHash: string): Promise<StoredShare | null>;
}

/** Códigos aleatórios dos links e o hash que o banco guarda, como nos convites (BR13). */
export interface ShareCodes {
  create(): string;
  hash(code: string): string;
}

/**
 * O evento lido depois de conferir um link de repertório, sem exigir que a conta participe do
 * ministério: o link é a autorização (ADR-041). Nenhum outro caso de uso usa esta porta.
 */
export interface SharedEvents {
  find(eventId: string): Promise<MinistryEvent | null>;
}

/** Quem compartilhou: o nome do ministério ou, no espaço pessoal, o nome da pessoa. */
export interface SharingSources {
  nameOf(ministryId: string): Promise<{ readonly name: string; readonly personal: boolean }>;
}
