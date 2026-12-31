import { SIGNUP_DIGEST_TIMEZONE, type SignupNoticePreferences } from '@missa/domain';
import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database';
import type { Queryable } from '../../database/database';
import type {
  SignupDigestSource,
  SignupNoticeSettingsRepository,
  SignupPushSource,
} from '../application/ports';
import { deviceOf, devicesOf, type DeviceRow } from './postgres-reminder-candidates';

/** Nem excluída, nem aguardando exclusão (ADR-022). */
const existing = (user: string) => `${user}.auth_issuer <> 'deleted' AND NOT EXISTS (
  SELECT 1 FROM account_deletions deletion
  WHERE deletion.user_id = ${user}.id AND deletion.purged_at IS NULL)`;

/**
 * Quem recebe é decidido a cada rodada: quem deixou de administrar não recebe mais nada. Só
 * consulta as contas, direto na tabela, como a leitura dos lembretes (ADR-044).
 */
@Injectable()
export class PostgresSignupNotices
  implements SignupNoticeSettingsRepository, SignupPushSource, SignupDigestSource
{
  constructor(@Inject(Database) private readonly db: Queryable) {}

  async find(userId: string): Promise<SignupNoticePreferences | null> {
    const { rows } = await this.db.query<SignupNoticePreferences>(
      `SELECT push_enabled AS push, email_enabled AS email
       FROM signup_notice_preferences WHERE user_id = $1`,
      [userId],
    );
    return rows[0] ?? null;
  }

  async save(userId: string, { push, email }: SignupNoticePreferences): Promise<void> {
    await this.db.query(
      `INSERT INTO signup_notice_preferences (user_id, push_enabled, email_enabled)
       VALUES ($1, $2, $3)
       ON CONFLICT (user_id) DO UPDATE SET
         push_enabled = EXCLUDED.push_enabled, email_enabled = EXCLUDED.email_enabled,
         updated_at = now()`,
      [userId, push, email],
    );
  }

  async pushRecipients() {
    const { rows } = await this.db.query<{ userId: string; devices: DeviceRow[] }>(
      `SELECT admin.id AS "userId", devices.list AS devices
       FROM users admin
       LEFT JOIN signup_notice_preferences preference ON preference.user_id = admin.id
       CROSS JOIN LATERAL (${devicesOf('admin.id', 'now()')}) devices
       WHERE admin.is_admin AND ${existing('admin')}
         AND COALESCE(preference.push_enabled, true) AND devices.list IS NOT NULL
       ORDER BY admin.id`,
      [],
    );
    return rows.map(({ userId, devices }) => ({ userId, devices: devices.map(deviceOf) }));
  }

  async claimNewcomers(recipientId: string, withinMs: number): Promise<string[]> {
    const { rows } = await this.db.query<{ name: string }>(
      `WITH claimed AS (
         INSERT INTO signup_notices (recipient_id, user_id)
         SELECT $1, newcomer.id FROM users newcomer
         WHERE newcomer.created_at > now() - $2 * interval '1 millisecond'
           AND newcomer.id <> $1 AND ${existing('newcomer')}
         ON CONFLICT DO NOTHING
         RETURNING user_id
       )
       SELECT account.display_name AS name
       FROM claimed JOIN users account ON account.id = claimed.user_id
       ORDER BY account.created_at, account.id`,
      [recipientId, withinMs],
    );
    return rows.map(({ name }) => name);
  }

  async forgetNoticesOlderThan(ageMs: number): Promise<void> {
    await this.db.query(
      `DELETE FROM signup_notices WHERE claimed_at < now() - $1 * interval '1 millisecond'`,
      [ageMs],
    );
  }

  async emailRecipients() {
    const { rows } = await this.db.query<{ userId: string; email: string }>(
      `SELECT admin.id AS "userId", admin.email
       FROM users admin
       LEFT JOIN signup_notice_preferences preference ON preference.user_id = admin.id
       WHERE admin.is_admin AND ${existing('admin')} AND admin.email <> ''
         AND COALESCE(preference.email_enabled, true)
       ORDER BY admin.id`,
      [],
    );
    return rows;
  }

  async newcomersOn(day: string, exceptUserId: string): Promise<string[]> {
    const { rows } = await this.db.query<{ name: string }>(
      `SELECT newcomer.display_name AS name
       FROM users newcomer
       WHERE newcomer.created_at >= $1::date::timestamp AT TIME ZONE $2
         AND newcomer.created_at < ($1::date + 1)::timestamp AT TIME ZONE $2
         AND newcomer.id <> $3 AND ${existing('newcomer')}
       ORDER BY newcomer.created_at, newcomer.id`,
      [day, SIGNUP_DIGEST_TIMEZONE, exceptUserId],
    );
    return rows.map(({ name }) => name);
  }

  async claimDigest(recipientId: string, day: string): Promise<boolean> {
    const { rowCount } = await this.db.query(
      `INSERT INTO signup_digests (recipient_id, day) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
      [recipientId, day],
    );
    return rowCount === 1;
  }

  async releaseDigest(recipientId: string, day: string): Promise<void> {
    await this.db.query('DELETE FROM signup_digests WHERE recipient_id = $1 AND day = $2', [
      recipientId,
      day,
    ]);
  }
}
