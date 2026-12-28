import { ROSTER_NOTICE_DELAY_MS, type RosterAnswer } from '@missa/domain';
import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database';
import type { Queryable } from '../../database/database';
import type { NoticeRecipient, RosterNoticeRound, RosterNoticeSource } from '../application/ports';
import { preferencesFromRow, type PreferencesRow } from './postgres-notification-preferences';
import {
  deviceOf,
  devicesOf,
  PREFERENCE_COLUMNS,
  type DeviceRow,
} from './postgres-reminder-candidates';

interface SubjectRow {
  eventId: string;
  title: string;
  startsAt: Date;
  timezone: string;
  userId: string;
  assignedBy: string | null;
  assignedAt: Date;
  answer: RosterAnswer;
  answeredAt: Date | null;
  rescheduledAt: Date | null;
  announcesReschedule: boolean;
}

interface RecipientRow extends PreferencesRow {
  userId: string;
  devices: DeviceRow[];
}

/** Só consulta, direto nas tabelas, como a dos lembretes: a regra fica no domínio (ADR-044). */
@Injectable()
export class PostgresRosterNotices implements RosterNoticeSource {
  constructor(@Inject(Database) private readonly db: Queryable) {}

  async subjects(): Promise<RosterNoticeRound> {
    const clock = await this.db.query<{ now: Date }>('SELECT now() AS now', []);
    const now = clock.rows[0]?.now;
    if (!now) throw new Error('Database clock unavailable');
    // Deixa de fora, a cada minuto, quem não pode ter aviso; quem decide é o domínio.
    const { rows } = await this.db.query<SubjectRow>(
      `SELECT event.id AS "eventId", event.title, event.starts_at AS "startsAt", event.timezone,
              entry.user_id AS "userId", assigner.user_id AS "assignedBy",
              entry.assigned_at AS "assignedAt", entry.answer, entry.answered_at AS "answeredAt",
              entry.rescheduled_at AS "rescheduledAt",
              entry.announces_reschedule AS "announcesReschedule"
       FROM roster_entries entry
       JOIN events event ON event.id = entry.event_id
       JOIN ministry_members member
         ON member.ministry_id = event.ministry_id AND member.user_id = entry.user_id
           AND member.status = 'active'
       LEFT JOIN ministry_members assigner
         ON assigner.ministry_id = event.ministry_id AND assigner.user_id = entry.assigned_by
           AND assigner.status = 'active'
       WHERE event.status = 'scheduled' AND event.finished_at IS NULL AND event.starts_at > $1
         AND ((entry.answer = 'pending'
               AND (entry.assigned_at >= $1 - $2 * interval '1 millisecond'
                    OR entry.rescheduled_at >= $1 - $2 * interval '1 millisecond'
                    OR event.starts_at <= $1 + interval '3 days'))
              OR (entry.answer = 'not_going'
                  AND entry.answered_at >= $1 - $2 * interval '1 millisecond'))
       ORDER BY event.starts_at, event.id, entry.user_id`,
      [now, ROSTER_NOTICE_DELAY_MS],
    );
    return {
      now,
      subjects: rows.map(({ eventId: id, title, startsAt, timezone, ...entry }) => ({
        ...entry,
        event: { id, title, startsAt, timezone },
      })),
    };
  }

  async recipients(userIds: readonly string[]): Promise<NoticeRecipient[]> {
    const { rows } = await this.db.query<RecipientRow>(
      `SELECT person.id AS "userId", ${PREFERENCE_COLUMNS}, devices.list AS devices
       FROM unnest($1::uuid[]) AS person (id)
       LEFT JOIN notification_preferences preference ON preference.user_id = person.id
       CROSS JOIN LATERAL (${devicesOf('person.id', 'now()')}) devices
       WHERE devices.list IS NOT NULL`,
      [userIds],
    );
    return rows.map((row) => ({
      userId: row.userId,
      preferences: preferencesFromRow(row),
      devices: row.devices.map(deviceOf),
    }));
  }
}
