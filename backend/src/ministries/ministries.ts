import type { MinistrySummary } from '@missa/api-client';
import { CAPABILITIES } from '@missa/domain';
import type { Ministry } from '@missa/domain';
import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../database/database';

interface MinistryInput {
  readonly name: string;
  readonly community: string;
}

@Injectable()
export class Ministries {
  constructor(@Inject(Database) private readonly database: Database) {}

  async create(userId: string, { name, community }: MinistryInput): Promise<Ministry> {
    // One PostgreSQL statement commits the ministry, roles, grants and creator membership together.
    const created = await this.database.query<Ministry>(
      `WITH new_ministry AS (
         INSERT INTO ministries (name, community, created_by) VALUES ($1, $2, $3)
         RETURNING id, name, community
       ), new_roles AS (
         INSERT INTO ministry_roles (ministry_id, name)
         SELECT new_ministry.id, role.name
         FROM new_ministry CROSS JOIN (VALUES ($4::text), ($5::text)) AS role(name)
         RETURNING id, ministry_id, name
       ), initial_permissions AS (
         INSERT INTO role_permissions (role_id, capability)
         SELECT id, unnest($6::text[]) FROM new_roles WHERE name = $4
       ), first_member AS (
         INSERT INTO ministry_members (ministry_id, user_id, role_id)
         SELECT ministry_id, $3, id FROM new_roles WHERE name = $4
       )
       SELECT id, name, community FROM new_ministry`,
      [name, community, userId, 'Coordenação', 'Músicos', [...CAPABILITIES]],
    );
    const ministry = created.rows[0];
    if (!ministry) throw new Error('Created ministry could not be loaded');
    return ministry;
  }

  async listFor(userId: string): Promise<MinistrySummary[]> {
    const { rows } = await this.database.query<MinistrySummary>(
      `SELECT jsonb_build_object('id', ministry.id, 'name', ministry.name, 'community', ministry.community) AS ministry,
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
