import type { Capability, MinistryEvent } from '@missa/domain';

/** Quando uma data do evento começa e, no retiro, termina. */
export interface EventDate {
  readonly startsAt: string;
  readonly endDate: string | null;
  readonly endTime: string | null;
}

export interface EventFields extends EventDate {
  readonly title: string;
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

/** Uma data do evento e o local dela no ministério de destino. */
export interface DateMove {
  readonly eventId: string;
  readonly locationId: string;
}

export interface EventRepository {
  list(ministryId: string): Promise<MinistryEvent[]>;
  /**
   * `write` trava antes a primeira data do evento, que serve de trava para todas (ADR-040): quem
   * escreve em datas diferentes do mesmo evento espera a vez, sem impasse.
   */
  find(eventId: string, lock?: 'read' | 'write'): Promise<MinistryEvent | null>;
  insert(event: Linked<NewEvent>, createdBy: string): Promise<MinistryEvent>;
  /** O mesmo evento em outra data: copia tudo que não é dela, inclusive o local e a autoria. */
  insertDate(eventId: string, date: EventDate): Promise<MinistryEvent>;
  /** Trava todas as datas do evento até o fim da transação e as devolve em ordem. */
  lockDates(seriesId: string): Promise<MinistryEvent[]>;
  /** Leva o título do evento às outras datas dele, inclusive às canceladas. */
  renameOtherDates(event: MinistryEvent): Promise<void>;
  /**
   * Só grava se o evento continuar agendado e na versão esperada; senão, `null`. Sem
   * `locationId`, o vínculo atual é mantido.
   */
  updateScheduled(
    eventId: string,
    version: number,
    fields: Linked<EventFields>,
  ): Promise<MinistryEvent | null>;
  /** Leva as datas, já travadas, para outro ministério de uma vez só. */
  moveDates(ministryId: string, moves: readonly DateMove[]): Promise<MinistryEvent[]>;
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
