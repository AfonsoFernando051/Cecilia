import type { MinistrySummary } from '@missa/api-client';
import { CAPABILITIES } from '@missa/domain';
import type { Ministry } from '@missa/domain';
import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database';
import type { Queryable } from '../../database/database';
import type { MinistryRepository, NewMinistry } from '../application/ports';

@Injectable()
export class PostgresMinistries implements MinistryRepository {
  constructor(@Inject(Database) private readonly db: Queryable) {}

  async create(ministry: NewMinistry): Promise<Ministry> {
    // One PostgreSQL statement commits the ministry, roles, grants and creator membership together.
    const created = await this.db.query<Ministry>(
      `WITH new_ministry AS (
         INSERT INTO ministries (name, created_by) VALUES ($1, $2)
         RETURNING id, name
       ), new_roles AS (
         INSERT INTO ministry_roles (ministry_id, name)
         SELECT new_ministry.id, role.name
         FROM new_ministry CROSS JOIN (VALUES ($3::text), ($4::text)) AS role(name)
         RETURNING id, ministry_id, name
       ), initial_permissions AS (
         INSERT INTO role_permissions (role_id, capability)
         SELECT id, unnest($5::text[]) FROM new_roles WHERE name = $3
       ), first_member AS (
         INSERT INTO ministry_members (ministry_id, user_id, role_id)
         SELECT ministry_id, $2, id FROM new_roles WHERE name = $3
       )
       SELECT id, name FROM new_ministry`,
      [
        ministry.name,
        ministry.createdBy,
        ministry.coordinatorRole,
        ministry.musicianRole,
        [...ministry.coordinatorCapabilities],
      ],
    );
    const [row] = created.rows;
    if (!row) throw new Error('Created ministry could not be loaded');
    return row;
  }

  async summariesOf(userId: string): Promise<MinistrySummary[]> {
    const { rows } = await this.db.query<MinistrySummary>(
      `SELECT jsonb_build_object('id', ministry.id, 'name', ministry.name) AS ministry,
              role.name AS "roleName",
              ARRAY(SELECT capability FROM role_permissions WHERE role_id = role.id ORDER BY array_position($2::text[], capability)) AS capabilities,
              (SELECT count(*)::integer FROM ministry_members
               WHERE ministry_id = ministry.id AND status = 'active') AS "memberCount"
       FROM ministry_members membership
       JOIN ministries ministry ON ministry.id = membership.ministry_id
       JOIN ministry_roles role ON role.id = membership.role_id AND role.ministry_id = ministry.id
       WHERE membership.user_id = $1 AND membership.status = 'active'
       ORDER BY ministry.name, ministry.id`,
      [userId, [...CAPABILITIES]],
    );
    return rows;
  }
}
