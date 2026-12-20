import type { EventRecurrence, MinistryEvent, RecurrenceRule } from '@missa/domain';
import { expect, vi } from 'vitest';
import { EventRecurrences } from '../src/events/application/recurrences';
import { SystemClock } from '../src/kernel/infrastructure/system-clock';
import type { Harness } from './harness';

export interface CreatedRecurrence {
  readonly recurrence: EventRecurrence;
  readonly firstOccurrence: MinistryEvent;
}

export interface ChangedRecurrence {
  readonly recurrence: EventRecurrence;
  readonly releasedCount: number;
}

/** Uma missa fictícia que se repete pela regra dada, com o que mais o teste mudar. */
export const recurringMass = (rule: RecurrenceRule, extra: Record<string, unknown> = {}) => ({
  type: 'mass',
  title: 'Missa que se repete (fictícia)',
  location: 'Capela de teste',
  timezone: 'America/Sao_Paulo',
  startTime: '19:00',
  rule,
  ...extra,
});

/** "Esta e as seguintes", com o que a regra já tem e as mudanças dadas. */
export const changeBody = (recurrence: EventRecurrence, body: Record<string, unknown>) => ({
  title: recurrence.title,
  location: recurrence.location,
  timezone: recurrence.timezone,
  startTime: recurrence.startTime,
  pattern: recurrence.rule.pattern,
  end: recurrence.rule.end,
  ...body,
});

/** Repetições pela própria API (ADR-043). `harness` é lido a cada uso: nasce no `beforeAll`. */
export function recurrenceFixtures(harness: () => Harness) {
  const create = (token: string, ministryId: string, body: Record<string, unknown>) =>
    harness().request(`/ministries/${ministryId}/recurrences`, token, { body });

  async function created(
    token: string,
    ministryId: string,
    body: Record<string, unknown>,
  ): Promise<CreatedRecurrence> {
    const response = await create(token, ministryId, body);
    expect(response.status).toBe(201);
    return (await response.json()) as CreatedRecurrence;
  }

  const change = (token: string, recurrence: EventRecurrence, body: Record<string, unknown>) =>
    harness().request(`/recurrences/${recurrence.id}/changes`, token, {
      body: changeBody(recurrence, body),
      headers: { 'if-match': `"${recurrence.version}"` },
    });

  const end = (token: string, recurrence: EventRecurrence, fromDate: string) =>
    harness().request(`/recurrences/${recurrence.id}/end`, token, {
      body: { fromDate },
      headers: { 'if-match': `"${recurrence.version}"` },
    });

  const events = async (token: string, ministryId: string) =>
    (await (
      await harness().request(`/ministries/${ministryId}/events`, token)
    ).json()) as MinistryEvent[];

  const occurrencesOf = async (token: string, ministryId: string, recurrenceId: string) =>
    (await events(token, ministryId)).filter((event) => event.recurrenceId === recurrenceId);

  const recurrencesOf = async (token: string, ministryId: string) =>
    (await (
      await harness().request(`/ministries/${ministryId}/recurrences`, token)
    ).json()) as EventRecurrence[];

  /** Para o relógio da API no instante dado; `vi.restoreAllMocks` o solta. */
  const setClock = (instant: string) =>
    vi.spyOn(harness().get(SystemClock), 'now').mockImplementation(() => new Date(instant));

  /**
   * A rotina de hora em hora, como se o horizonte da regra tivesse passado. A fila da rotina vem
   * do relógio do banco, que não acompanha o relógio parado do teste.
   */
  async function routine(recurrenceId: string) {
    await harness().database.query(
      'UPDATE event_recurrences SET generated_until = NULL WHERE id = $1',
      [recurrenceId],
    );
    return harness().get(EventRecurrences).generateDue();
  }

  return {
    create,
    created,
    change,
    end,
    events,
    occurrencesOf,
    recurrencesOf,
    setClock,
    routine,
  };
}
