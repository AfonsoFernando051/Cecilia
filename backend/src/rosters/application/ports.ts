import type {
  Capability,
  MinistryEvent,
  RosterAnswer,
  RosterFunction,
  RosterFunctions,
} from '@missa/domain';

/** Uma linha da escala, sem o nome: ele vem de quem participa do ministério hoje. */
export interface StoredRosterEntry extends RosterFunctions {
  readonly userId: string;
  readonly answer: RosterAnswer;
  readonly reason: string | null;
}

export interface RosterAssignment extends RosterFunctions {
  readonly eventId: string;
  readonly userId: string;
  readonly assignedBy: string;
}

export interface RosterRepository {
  entriesOf(eventId: string): Promise<StoredRosterEntry[]>;
  /** Põe a pessoa na escala; se já está, só troca as funções e mantém a resposta. */
  assign(assignment: RosterAssignment): Promise<void>;
  remove(eventId: string, userId: string): Promise<void>;
  /** `false` quando a pessoa não está na escala. */
  answer(
    eventId: string,
    userId: string,
    answer: RosterAnswer,
    reason: string | null,
  ): Promise<boolean>;
  /** As funções criadas por esta pessoa em qualquer escala, sem repetição. */
  customFunctionsBy(userId: string): Promise<string[]>;
  /** O que a pessoa ainda não respondeu, também de eventos que já passaram. */
  unansweredOf(userId: string): Promise<(RosterFunctions & { readonly eventId: string })[]>;
  /** As funções da pessoa em qualquer data do evento, menos nas que ela disse que não vai. */
  functionsInSeries(userId: string, seriesId: string): Promise<RosterFunction[]>;
  /** Apaga os motivos dos eventos que terminaram até o instante dado; as respostas ficam. */
  forgetReasons(until: Date): Promise<void>;
  /** Tira a pessoa das escalas e o nome dela das que montou (ADR-022). */
  eraseOf(userId: string): Promise<void>;
}

/** O que este módulo precisa dos eventos; toda leitura confere a participação (BR03). */
export interface RosterEvents {
  get(userId: string, eventId: string, lock?: 'read' | 'write'): Promise<MinistryEvent>;
  upcomingOf(userId: string, eventIds: readonly string[]): Promise<MinistryEvent[]>;
}

export interface RosterMinistries {
  capabilitiesOf(userId: string, ministryId: string): Promise<readonly Capability[]>;
  activeMembers(ministryId: string): Promise<readonly { userId: string; displayName: string }[]>;
}
