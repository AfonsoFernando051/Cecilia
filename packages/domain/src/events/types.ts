export const EVENT_TYPES = [
  'mass',
  'rehearsal',
  'retreat',
  'praise-adoration',
  'fellowship',
  'novena',
  'wedding',
] as const;

export type EventType = (typeof EVENT_TYPES)[number];

export type EventStatus = 'scheduled' | 'cancelled';

export interface MinistryEvent {
  readonly id: string;
  readonly ministryId: string;
  /**
   * O que une as datas do mesmo evento: o id da primeira, igual em todas (BR39). Ausente em
   * respostas de servidores anteriores às várias datas; lê-se com `seriesIdOf`.
   */
  readonly seriesId?: string;
  /**
   * A repetição de onde a ocorrência veio (BR42); `null` no evento avulso. Ausente em respostas de
   * servidores anteriores à repetição.
   */
  readonly recurrenceId?: string | null;
  /**
   * A data local (AAAA-MM-DD) que a repetição deu à ocorrência, mesmo que "Só esta data" a tenha
   * movido (BR43); `null` no evento avulso. Ausente em respostas de servidores anteriores a ela.
   */
  readonly recurrenceDate?: string | null;
  /** Autor original. Ausente em respostas de servidores anteriores à transferência. */
  readonly createdBy?: string;
  readonly type: EventType;
  readonly title: string;
  /** Instante em ISO 8601 (UTC). */
  readonly startsAt: string;
  /** Último dia (AAAA-MM-DD) no fuso do local. Só o retiro tem; nos demais é `null` (ADR-025). */
  readonly endDate: string | null;
  /**
   * Horário (HH:MM) do término no último dia, no fuso do local. Só o retiro tem; `null` também
   * nos retiros gravados sem ele.
   */
  readonly endTime: string | null;
  /** Fuso IANA do local, ex.: America/Sao_Paulo. */
  readonly timezone: string;
  readonly location: string;
  readonly status: EventStatus;
  /**
   * Instante (ISO 8601, UTC) em que a equipe encerrou o evento de um dia. Sem término fixo, ele
   * fica em andamento até isso (BR18). Ausente nas cópias anteriores ao campo; vale como `null`.
   */
  readonly finishedAt?: string | null;
  /** Avança a cada mudança; base da concorrência otimista (If-Match). */
  readonly version: number;
}
