export const EVENT_TYPES = ['mass', 'rehearsal', 'retreat', 'praise-adoration'] as const;

export type EventType = (typeof EVENT_TYPES)[number];

export type EventStatus = 'scheduled' | 'cancelled';

export interface MinistryEvent {
  readonly id: string;
  readonly ministryId: string;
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
  /** Avança a cada mudança; base da concorrência otimista (If-Match). */
  readonly version: number;
}
