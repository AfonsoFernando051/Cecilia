import type {
  Capability,
  MinistryEvent,
  SetlistDraft,
  SetlistItem,
  SetlistRevision,
  SetlistVersionReference,
} from '@missa/domain';

export interface StoredDraft {
  readonly draftVersion: number;
  readonly draft: SetlistDraft;
}

export interface SetlistRepository {
  /** Cria o repertório no primeiro acesso, trava-o até o fim da transação e devolve a versão. */
  lock(eventId: string): Promise<number>;
  /** O rascunho e sua versão; os itens só para quem edita (US03). */
  readDraft(eventId: string, canEdit: boolean): Promise<StoredDraft>;
  draftItems(eventId: string): Promise<SetlistItem[]>;
  /** Troca os itens do rascunho e avança a versão dele. */
  replaceDraft(eventId: string, items: readonly SetlistItem[]): Promise<void>;
  latestRevision(eventId: string): Promise<SetlistRevision | null>;
  wasPublished(eventId: string, idempotencyKey: string): Promise<boolean>;
  insertRevision(eventId: string, revision: SetlistRevision, idempotencyKey: string): Promise<void>;
}

/** O que este módulo precisa dos eventos: o evento, para quem participa do ministério dele. */
export interface EventLookup {
  get(userId: string, eventId: string, lock?: 'read' | 'write'): Promise<MinistryEvent>;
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
