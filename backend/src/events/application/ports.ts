import type { Capability, MinistryEvent } from '@missa/domain';

export interface EventFields {
  readonly title: string;
  readonly startsAt: string;
  readonly endDate: string | null;
  readonly endTime: string | null;
  readonly timezone: string;
  readonly location: string;
}

export interface NewEvent extends EventFields {
  readonly ministryId: string;
  readonly type: MinistryEvent['type'];
}

/** Campos a gravar, com o vínculo ao cadastro de locais. */
export type Linked<Fields extends EventFields> = Fields & { readonly locationId: string | null };

export interface EventLocation {
  readonly id: string;
  readonly name: string;
}

export interface EventRepository {
  list(ministryId: string): Promise<MinistryEvent[]>;
  find(eventId: string, lock?: 'read' | 'write'): Promise<MinistryEvent | null>;
  insert(event: Linked<NewEvent>, createdBy: string): Promise<MinistryEvent>;
  /**
   * Só grava se o evento continuar agendado e na versão esperada; senão, `null`. Sem
   * `locationId`, o vínculo atual é mantido.
   */
  updateScheduled(
    eventId: string,
    version: number,
    fields: Linked<EventFields>,
  ): Promise<MinistryEvent | null>;
  moveScheduled(
    eventId: string,
    version: number,
    ministryId: string,
    locationId: string,
  ): Promise<MinistryEvent | null>;
  /** `null` se o evento não está agendado ou tem término próprio (retiro). */
  finishScheduled(eventId: string, finishedAt: Date): Promise<MinistryEvent | null>;
  /** `null` quando já estava cancelado: o cancelamento é definitivo e acontece uma vez. */
  cancelScheduled(eventId: string): Promise<MinistryEvent | null>;
}

export interface LocationRepository {
  /**
   * O local do ministério com este nome, criado se preciso. Numa gravação simultânea, o
   * segundo espera o primeiro confirmar e encontra o registro dele.
   */
  findOrCreate(ministryId: string, name: string): Promise<EventLocation>;
  /** Locais em uso por algum evento do ministério; primeiro os que começam com o texto. */
  search(ministryId: string, search: string): Promise<EventLocation[]>;
}

/** O que este módulo precisa dos ministérios: autorização por ministério (RNF01, BR03). */
export interface MinistryAuthorization {
  requireMember(userId: string, ministryId: string): Promise<void>;
  requireCapability(userId: string, ministryId: string, capability: Capability): Promise<void>;
}
