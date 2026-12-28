import {
  SETLIST_LEAD_DAYS,
  SETLIST_REPEAT_HOURS,
  START_LEAD_MINUTES,
  type NotificationPreferences,
} from '@missa/domain';
import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database';
import type { Queryable } from '../../database/database';
import type { NotificationPreferencesRepository } from '../application/ports';

/** As colunas da tabela; todas nulas quando a pessoa não tem linha, num LEFT JOIN. */
export interface PreferencesRow {
  setlistEnabled: boolean | null;
  setlistLeadDays: number | null;
  setlistRepeatHours: number | null;
  startEnabled: boolean | null;
  startLeadMinutes: number | null;
  rosterEnabled: boolean | null;
}

/** O valor de uma lista fechada; o banco já a confere, e outro valor é falha do servidor. */
function oneOf<Option>(options: readonly Option[], value: unknown): Option {
  const found = options.find((option) => option === value);
  if (found === undefined) throw new Error('Unexpected notification preference');
  return found;
}

/** `null` sem linha: valem os padrões. */
export function preferencesFromRow(row: PreferencesRow): NotificationPreferences | null {
  const { setlistEnabled, startEnabled, rosterEnabled } = row;
  if (setlistEnabled === null || startEnabled === null || rosterEnabled === null) return null;
  return {
    setlist: {
      enabled: setlistEnabled,
      leadDays: oneOf(SETLIST_LEAD_DAYS, row.setlistLeadDays),
      repeatHours: oneOf(SETLIST_REPEAT_HOURS, row.setlistRepeatHours),
    },
    start: {
      enabled: startEnabled,
      leadMinutes: oneOf(START_LEAD_MINUTES, row.startLeadMinutes),
    },
    roster: { enabled: rosterEnabled },
  };
}

@Injectable()
export class PostgresNotificationPreferences implements NotificationPreferencesRepository {
  constructor(@Inject(Database) private readonly db: Queryable) {}

  async find(userId: string): Promise<NotificationPreferences | null> {
    const { rows } = await this.db.query<PreferencesRow>(
      `SELECT setlist_enabled AS "setlistEnabled", setlist_lead_days AS "setlistLeadDays",
              setlist_repeat_hours AS "setlistRepeatHours", start_enabled AS "startEnabled",
              start_lead_minutes AS "startLeadMinutes", roster_enabled AS "rosterEnabled"
       FROM notification_preferences WHERE user_id = $1`,
      [userId],
    );
    return rows[0] ? preferencesFromRow(rows[0]) : null;
  }

  async save(userId: string, { setlist, start, roster }: NotificationPreferences): Promise<void> {
    await this.db.query(
      `INSERT INTO notification_preferences
         (user_id, setlist_enabled, setlist_lead_days, setlist_repeat_hours, start_enabled,
          start_lead_minutes, roster_enabled)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (user_id) DO UPDATE SET
         setlist_enabled = EXCLUDED.setlist_enabled,
         setlist_lead_days = EXCLUDED.setlist_lead_days,
         setlist_repeat_hours = EXCLUDED.setlist_repeat_hours,
         start_enabled = EXCLUDED.start_enabled,
         start_lead_minutes = EXCLUDED.start_lead_minutes,
         roster_enabled = EXCLUDED.roster_enabled,
         updated_at = now()`,
      [
        userId,
        setlist.enabled,
        setlist.leadDays,
        setlist.repeatHours,
        start.enabled,
        start.leadMinutes,
        roster.enabled,
      ],
    );
  }
}
