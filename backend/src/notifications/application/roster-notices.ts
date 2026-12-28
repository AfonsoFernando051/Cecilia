import { DEFAULT_NOTIFICATION_PREFERENCES, dueRosterNotices } from '@missa/domain';
import { mapWithLimit } from './map-with-limit';
import {
  NoticeDelivery,
  NOTICES_AT_ONCE,
  type DispatchReport,
  type NoticeDeliveryDependencies,
} from './notice-delivery';
import type { RosterNoticeSource } from './ports';

export interface RosterNoticesDependencies extends NoticeDeliveryDependencies {
  readonly source: RosterNoticeSource;
}

/**
 * Uma rodada dos avisos da escala (BR60, ADR-054). Decide na hora do envio, como os lembretes: quem
 * saiu da escala ou já respondeu antes da rodada não recebe nada.
 */
export class RosterNotices {
  private readonly delivery: NoticeDelivery;

  constructor(private readonly deps: RosterNoticesDependencies) {
    this.delivery = new NoticeDelivery(deps);
  }

  async run(): Promise<DispatchReport> {
    const { now, subjects } = await this.deps.source.subjects();
    const due = subjects.flatMap(({ event, ...entry }) =>
      dueRosterNotices({ ...entry, startsAt: event.startsAt }, now).map((notice) => ({
        ...notice,
        event,
      })),
    );
    if (due.length === 0) return { outcomes: [] };
    const userIds = [...new Set(due.map(({ userId }) => userId))];
    const recipients = new Map(
      (await this.deps.source.recipients(userIds)).map((person) => [person.userId, person]),
    );
    const outcomes = await mapWithLimit(
      due,
      NOTICES_AT_ONCE,
      async ({ kind, userId, dueAt, event }) => {
        const person = recipients.get(userId);
        const { roster } = person?.preferences ?? DEFAULT_NOTIFICATION_PREFERENCES;
        if (!person || !roster.enabled) return [];
        const delivery = { userId, eventId: event.id, kind, dueAt };
        return this.delivery.deliver(delivery, person.devices, { kind, event });
      },
    );
    return { outcomes: outcomes.flat() };
  }
}
