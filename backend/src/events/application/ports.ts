import type {
  Capability,
  EventRecurrence,
  MinistryEvent,
  Occurrence,
  RecurrenceRule,
} from '@missa/domain';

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

/**
 * A edição de um evento. `detachesFromRule` marca a ocorrência cujo título, horário ou local
 * mudou em "Só esta data": ela deixa de seguir as mudanças da regra (BR43).
 */
export type EventChange = Linked<EventFields> & { readonly detachesFromRule: boolean };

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
  /** Dos eventos, os agendados que ainda não começaram, em ordem de início. */
  upcoming(eventIds: readonly string[], now: Date): Promise<MinistryEvent[]>;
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
    change: EventChange,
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

/** O que a repetição grava, já com o vínculo ao cadastro de locais (ADR-043). */
export interface NewRecurrence {
  readonly ministryId: string;
  readonly type: MinistryEvent['type'];
  readonly title: string;
  readonly location: string;
  readonly locationId: string;
  readonly timezone: string;
  readonly startTime: string;
  readonly rule: RecurrenceRule;
}

export interface RecurrenceRepository {
  /** As que ainda valem: nem encerradas por alguém, nem já sem ocorrências por vir. */
  listActive(ministryId: string): Promise<EventRecurrence[]>;
  /** Até o fim da transação, as criações no mesmo ministério passam uma de cada vez. */
  lockMinistry(ministryId: string): Promise<void>;
  countActive(ministryId: string): Promise<number>;
  find(recurrenceId: string, lock?: 'write'): Promise<EventRecurrence | null>;
  insert(recurrence: NewRecurrence, createdBy: string): Promise<EventRecurrence>;
  /** Grava a regra com o novo fim e a marca como encerrada; avança a versão. */
  end(recurrenceId: string, rule: RecurrenceRule, endedAt: Date): Promise<EventRecurrence>;
  /**
   * As que ainda não geraram as ocorrências até `horizonDays` à frente, no fuso de cada uma. O dia
   * de hoje vem do relógio do banco.
   */
  dueForGeneration(horizonDays: number): Promise<string[]>;
  /** Até que dia a regra já gerou; `complete` quando não há mais nenhuma ocorrência por vir. */
  markGenerated(recurrenceId: string, through: string, complete: boolean): Promise<void>;
}

/** Uma ocorrência gravada, com a data que a regra deu e se ela foi editada à parte (BR43). */
export interface StoredOccurrence {
  readonly event: MinistryEvent;
  readonly date: string;
  readonly detached: boolean;
}

/** O que a ocorrência passa a mostrar ao seguir a regra nova. */
export interface OccurrenceFields {
  readonly title: string;
  readonly startsAt: string;
  readonly timezone: string;
  readonly location: string;
  readonly locationId: string;
}

export interface OccurrenceRepository {
  /**
   * Grava as ocorrências que ainda não existem, com o título, o tipo, o local, o fuso e o autor da
   * regra. As datas que já existem nela ficam como estão, mesmo canceladas ou remarcadas.
   */
  insertMissing(recurrenceId: string, occurrences: readonly Occurrence[]): Promise<MinistryEvent[]>;
  /** As ocorrências da regra a partir da data, travadas para escrita, em ordem. */
  lockFrom(recurrenceId: string, fromDate: string): Promise<StoredOccurrence[]>;
  /** Passa a ocorrência a outra regra; com `fields`, também o que ela mostra. */
  reattach(eventId: string, recurrenceId: string, fields?: OccurrenceFields): Promise<void>;
  /** Tira as ocorrências da repetição: viram eventos avulsos. */
  release(eventIds: readonly string[]): Promise<void>;
  remove(eventIds: readonly string[]): Promise<void>;
}

/** O que este módulo precisa dos repertórios para apagar uma ocorrência intocada (ADR-043). */
export interface OccurrenceSetlists {
  /** Dos eventos, os que têm repertório: rascunho com música ou alguma publicação. */
  withSetlist(eventIds: readonly string[]): Promise<ReadonlySet<string>>;
  /** Apaga o repertório vazio desses eventos, para eles poderem sair. */
  discardEmpty(eventIds: readonly string[]): Promise<void>;
}

/**
 * A data mudou: as respostas voltam a "sem resposta", com os motivos apagados, menos a de quem a
 * mudou. Os eventos vêm em ordem de início: cada pessoa é avisada só do primeiro em que está (BR60).
 */
export type AskRosterAgain = (eventIds: readonly string[], changedBy: string) => Promise<void>;

/** O que este módulo precisa da escala ao mudar a data de um evento ou levá-lo para outro ministério (BR03, BR59). */
export interface EventRosters {
  /** Apaga a escala desses eventos, com as respostas e os motivos. */
  discard(eventIds: readonly string[]): Promise<void>;
  askAgain: AskRosterAgain;
}

/** O que este módulo precisa da escala: a ocorrência com alguém escalado não é apagada (BR43). */
export interface OccurrenceRosters {
  withRoster(eventIds: readonly string[]): Promise<ReadonlySet<string>>;
  askAgain: AskRosterAgain;
}
