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

/**
 * O repertório é um só para todas as datas do evento (BR39): `setlistId` é o id da primeira, como
 * `seriesIdOf` o dá.
 */
export interface SetlistRepository {
  /** Cria o repertório no primeiro acesso, trava-o até o fim da transação e devolve a versão. */
  lock(setlistId: string): Promise<number>;
  /** O rascunho e sua versão; os itens só para quem edita (US03). */
  readDraft(setlistId: string, canEdit: boolean): Promise<StoredDraft>;
  draftItems(setlistId: string): Promise<SetlistItem[]>;
  /** Troca os itens do rascunho e avança a versão dele. */
  replaceDraft(setlistId: string, items: readonly SetlistItem[]): Promise<void>;
  latestRevision(setlistId: string): Promise<SetlistRevision | null>;
  wasPublished(setlistId: string, idempotencyKey: string): Promise<boolean>;
  insertRevision(
    setlistId: string,
    revision: SetlistRevision,
    idempotencyKey: string,
  ): Promise<void>;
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
