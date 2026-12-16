import type {
  EventRecurrence,
  MonthWeek,
  RecurrenceEnd,
  RecurrencePattern,
  RecurrenceRule,
  Weekday,
} from '@missa/domain';
import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database';
import type { Queryable } from '../../database/database';
import type { NewRecurrence, RecurrenceRepository } from '../application/ports';

// Datas e horários vão como texto: o driver converteria `date` em instante no fuso do servidor.
const COLUMNS = `id, ministry_id AS "ministryId", type, title, location, timezone,
  to_char(start_time, 'HH24:MI') AS "startTime", to_char(starts_on, 'YYYY-MM-DD') AS "startsOn",
  frequency, repeat_interval AS "interval", weekdays, month_day AS "monthDay",
  month_week AS "monthWeek", weekday, to_char(until_date, 'YYYY-MM-DD') AS "until",
  occurrence_count AS "count", ended_at AS "endedAt", version`;

const ACTIVE = 'ended_at IS NULL AND NOT complete';

interface RecurrenceRow {
  readonly id: string;
  readonly ministryId: string;
  readonly type: EventRecurrence['type'];
  readonly title: string;
  readonly location: string;
  readonly timezone: string;
  readonly startTime: string;
  readonly startsOn: string;
  readonly frequency: RecurrencePattern['frequency'];
  readonly interval: number;
  readonly weekdays: Weekday[] | null;
  readonly monthDay: number | null;
  readonly monthWeek: MonthWeek | null;
  readonly weekday: Weekday | null;
  readonly until: string | null;
  readonly count: number | null;
  readonly endedAt: Date | null;
  readonly version: number;
}

/** As colunas do padrão; o banco garante que só a frequência certa as preenche. */
function patternOf(row: RecurrenceRow): RecurrencePattern {
  const { frequency, interval } = row;
  switch (frequency) {
    case 'weekly':
      return { frequency, interval, weekdays: row.weekdays ?? [] };
    case 'monthly-day':
      return { frequency, interval, monthDay: row.monthDay ?? 1 };
    case 'monthly-weekday':
      return { frequency, interval, monthWeek: row.monthWeek ?? 1, weekday: row.weekday ?? 0 };
    default:
      return { frequency, interval };
  }
}

function endOf({ until, count }: RecurrenceRow): RecurrenceEnd {
  if (until !== null) return { kind: 'until', until };
  if (count !== null) return { kind: 'count', count };
  return { kind: 'never' };
}

function recurrenceOf(row: RecurrenceRow): EventRecurrence {
  return {
    id: row.id,
    ministryId: row.ministryId,
    type: row.type,
    title: row.title,
    location: row.location,
    timezone: row.timezone,
    startTime: row.startTime,
    rule: { startsOn: row.startsOn, pattern: patternOf(row), end: endOf(row) },
    endedAt: row.endedAt?.toISOString() ?? null,
    version: row.version,
  };
}

/** Os valores das colunas do padrão, na ordem de `weekdays`, `month_day`, `month_week`, `weekday`. */
function patternValues(pattern: RecurrencePattern): unknown[] {
  return [
    pattern.frequency === 'weekly' ? [...pattern.weekdays].sort((a, b) => a - b) : null,
    pattern.frequency === 'monthly-day' ? pattern.monthDay : null,
    pattern.frequency === 'monthly-weekday' ? pattern.monthWeek : null,
    pattern.frequency === 'monthly-weekday' ? pattern.weekday : null,
  ];
}

const endValues = (end: RecurrenceEnd): unknown[] => [
  end.kind === 'until' ? end.until : null,
  end.kind === 'count' ? end.count : null,
];

@Injectable()
export class PostgresRecurrences implements RecurrenceRepository {
  constructor(@Inject(Database) private readonly db: Queryable) {}

  async listActive(ministryId: string): Promise<EventRecurrence[]> {
    const { rows } = await this.db.query<RecurrenceRow>(
      `SELECT ${COLUMNS} FROM event_recurrences
       WHERE ministry_id = $1 AND ${ACTIVE} ORDER BY created_at, id`,
      [ministryId],
    );
    return rows.map(recurrenceOf);
  }

  async lockMinistry(ministryId: string): Promise<void> {
    // O count(*) não trava as linhas que outra criação ainda vai inserir; a trava termina com a
    // transação.
    await this.db.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 43))', [ministryId]);
  }

  async countActive(ministryId: string): Promise<number> {
    const { rows } = await this.db.query<{ count: number }>(
      `SELECT count(*)::int AS count FROM event_recurrences WHERE ministry_id = $1 AND ${ACTIVE}`,
      [ministryId],
    );
    return rows[0]?.count ?? 0;
  }

  async find(recurrenceId: string, lock?: 'write'): Promise<EventRecurrence | null> {
    const { rows } = await this.db.query<RecurrenceRow>(
      `SELECT ${COLUMNS} FROM event_recurrences WHERE id = $1 ${lock ? 'FOR UPDATE' : ''}`,
      [recurrenceId],
    );
    return rows[0] ? recurrenceOf(rows[0]) : null;
  }

  async insert(recurrence: NewRecurrence, createdBy: string): Promise<EventRecurrence> {
    const { rule } = recurrence;
    const { rows } = await this.db.query<RecurrenceRow>(
      `INSERT INTO event_recurrences
         (ministry_id, type, title, location, location_id, timezone, start_time, starts_on,
          frequency, repeat_interval, weekdays, month_day, month_week, weekday, until_date,
          occurrence_count, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
       RETURNING ${COLUMNS}`,
      [
        recurrence.ministryId,
        recurrence.type,
        recurrence.title,
        recurrence.location,
        recurrence.locationId,
        recurrence.timezone,
        recurrence.startTime,
        rule.startsOn,
        rule.pattern.frequency,
        rule.pattern.interval,
        ...patternValues(rule.pattern),
        ...endValues(rule.end),
        createdBy,
      ],
    );
    if (!rows[0]) throw new Error('Created recurrence could not be loaded');
    return recurrenceOf(rows[0]);
  }

  async end(recurrenceId: string, rule: RecurrenceRule, endedAt: Date): Promise<EventRecurrence> {
    const { rows } = await this.db.query<RecurrenceRow>(
      `UPDATE event_recurrences
       SET until_date = $2, occurrence_count = $3, ended_at = $4, version = version + 1
       WHERE id = $1
       RETURNING ${COLUMNS}`,
      [recurrenceId, ...endValues(rule.end), endedAt],
    );
    if (!rows[0]) throw new Error('Ended recurrence could not be loaded');
    return recurrenceOf(rows[0]);
  }

  async dueForGeneration(horizonDays: number): Promise<string[]> {
    const { rows } = await this.db.query<{ id: string }>(
      `SELECT id FROM event_recurrences
       WHERE ${ACTIVE}
         AND (generated_until IS NULL
              OR generated_until < (now() AT TIME ZONE timezone)::date + $1::int)
       ORDER BY id`,
      [horizonDays],
    );
    return rows.map((row) => row.id);
  }

  async markGenerated(recurrenceId: string, through: string, complete: boolean): Promise<void> {
    await this.db.query(
      'UPDATE event_recurrences SET generated_until = $2, complete = $3 WHERE id = $1',
      [recurrenceId, through, complete],
    );
  }
}
