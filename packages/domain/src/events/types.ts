export type EventType = 'mass' | 'rehearsal';

export type EventStatus = 'scheduled' | 'cancelled';

export interface MinistryEvent {
  readonly id: string;
  readonly ministryId: string;
  readonly type: EventType;
  readonly title: string;
  /** Instante em ISO 8601 (UTC). */
  readonly startsAt: string;
  /** Fuso IANA do local, ex.: America/Sao_Paulo. */
  readonly timezone: string;
  readonly location: string;
  readonly status: EventStatus;
  /** Avança a cada mudança; base da concorrência otimista (If-Match). */
  readonly version: number;
}
