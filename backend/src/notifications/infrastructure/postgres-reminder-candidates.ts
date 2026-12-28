import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database';
import type { Queryable } from '../../database/database';
import type {
  DeviceOfRecipient,
  PushPlatform,
  ReminderCandidates,
  ReminderRecipient,
  ReminderRound,
} from '../application/ports';
import { preferencesFromRow, type PreferencesRow } from './postgres-notification-preferences';

/** Uma inscrição como o JSON da consulta a traz: token no app; endereço e chaves no navegador. */
export interface DeviceRow {
  id: string;
  platform: PushPlatform;
  token: string | null;
  endpoint: string | null;
  p256dh: string | null;
  auth: string | null;
}

interface CandidateRow extends PreferencesRow {
  eventId: string;
  title: string;
  startsAt: Date;
  timezone: string;
  createdAt: Date;
  setlistPublished: boolean;
  userId: string;
  devices: DeviceRow[];
  delivered: { kind: 'setlist' | 'start'; dueAt: string }[] | null;
}

/** As escolhas da pessoa, com `preference` no LEFT JOIN; tudo nulo sem linha. */
export const PREFERENCE_COLUMNS = `preference.setlist_enabled AS "setlistEnabled",
  preference.setlist_lead_days AS "setlistLeadDays",
  preference.setlist_repeat_hours AS "setlistRepeatHours",
  preference.start_enabled AS "startEnabled",
  preference.start_lead_minutes AS "startLeadMinutes",
  preference.roster_enabled AS "rosterEnabled"`;

/** Os aparelhos em sessões ativas de uma pessoa; `now` é o parâmetro do relógio da rodada. */
export const devicesOf = (userId: string, now: string) => `SELECT json_agg(json_build_object(
    'id', subscription.id, 'platform', subscription.platform,
    'token', subscription.token, 'endpoint', subscription.endpoint,
    'p256dh', subscription.p256dh, 'auth', subscription.auth)
    ORDER BY subscription.created_at) AS list
  FROM push_subscriptions subscription
  JOIN auth_sessions session ON session.id = subscription.session_id
  WHERE subscription.user_id = ${userId} AND subscription.expired_at IS NULL
    AND session.revoked_at IS NULL AND session.expires_at > ${now}`;

/**
 * Leitura dos eventos, dos membros ativos e da publicação direto nas tabelas, sem passar pelos
 * outros módulos: é só consulta, e a regra do aviso fica no domínio (ADR-044).
 */
@Injectable()
export class PostgresReminderCandidates implements ReminderCandidates {
  constructor(@Inject(Database) private readonly db: Queryable) {}

  async due(horizonMs: number): Promise<ReminderRound> {
    const clock = await this.db.query<{ now: Date }>('SELECT now() AS now', []);
    const now = clock.rows[0]?.now;
    if (!now) throw new Error('Database clock unavailable');
    // Nas várias datas (BR39), o repertório fica na primeira e vale para todas.
    const { rows } = await this.db.query<CandidateRow>(
      `SELECT event.id AS "eventId", event.title, event.starts_at AS "startsAt", event.timezone,
              event.created_at AS "createdAt",
              EXISTS (SELECT 1 FROM setlist_revisions revision
                      WHERE revision.event_id = COALESCE(event.series_id, event.id))
                AS "setlistPublished",
              member.user_id AS "userId",
              ${PREFERENCE_COLUMNS},
              devices.list AS devices, delivered.list AS delivered
       FROM events event
       JOIN ministry_members member
         ON member.ministry_id = event.ministry_id AND member.status = 'active'
       LEFT JOIN notification_preferences preference ON preference.user_id = member.user_id
       CROSS JOIN LATERAL (
         ${devicesOf('member.user_id', '$1')}
       ) devices
       CROSS JOIN LATERAL (
         SELECT json_agg(json_build_object('kind', delivery.kind, 'dueAt', delivery.due_at))
                  AS list
         FROM notification_deliveries delivery
         WHERE delivery.user_id = member.user_id AND delivery.event_id = event.id
       ) delivered
       WHERE event.status = 'scheduled' AND event.finished_at IS NULL
         AND event.starts_at > $1
         AND event.starts_at <= $1 + $2 * interval '1 millisecond'
         AND devices.list IS NOT NULL
       ORDER BY event.starts_at, event.id, member.user_id`,
      [now, horizonMs],
    );
    return { now, recipients: rows.map(recipientOf) };
  }
}

/** A restrição da tabela garante o token no app e o endereço e as chaves no navegador. */
export function deviceOf({
  id,
  platform,
  token,
  endpoint,
  p256dh,
  auth,
}: DeviceRow): DeviceOfRecipient {
  if (platform === 'web') {
    return {
      id,
      platform,
      endpoint: endpoint ?? '',
      keys: { p256dh: p256dh ?? '', auth: auth ?? '' },
    };
  }
  return { id, platform, token: token ?? '' };
}

function recipientOf(row: CandidateRow): ReminderRecipient {
  return {
    eventId: row.eventId,
    title: row.title,
    startsAt: row.startsAt,
    timezone: row.timezone,
    createdAt: row.createdAt,
    setlistPublished: row.setlistPublished,
    userId: row.userId,
    preferences: preferencesFromRow(row),
    devices: row.devices.map(deviceOf),
    delivered: (row.delivered ?? []).map(({ kind, dueAt }) => ({ kind, dueAt: new Date(dueAt) })),
  };
}
