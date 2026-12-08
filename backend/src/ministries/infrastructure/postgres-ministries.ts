import type { MinistrySummary } from '@missa/api-client';
import { CAPABILITIES } from '@missa/domain';
import type { Ministry, MinistryKind } from '@missa/domain';
import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database';
import type { Queryable } from '../../database/database';
import type { MinistryRepository, NewMinistry, NewPersonalSpace } from '../application/ports';

@Injectable()
export class PostgresMinistries implements MinistryRepository {
  constructor(@Inject(Database) private readonly db: Queryable) {}

  async create(ministry: NewMinistry): Promise<Ministry> {
    const created = await this.insert(ministry, 'group', ministry.musicianRole);
    if (!created) throw new Error('Created ministry could not be loaded');
    return created;
  }

  async findOrCreatePersonalSpace(space: NewPersonalSpace): Promise<Ministry> {
    const created = await this.insert(space, 'personal', null);
    if (created) return created;
    // Outro pedido gravou primeiro: o índice único o fez esperar até ele terminar.
    const { rows } = await this.db.query<Ministry>(
      "SELECT id, name, kind FROM ministries WHERE created_by = $1 AND kind = 'personal'",
      [space.createdBy],
    );
    if (!rows[0]) throw new Error('Personal space could not be loaded');
    return rows[0];
  }

  /** `undefined` quando a conta já tem o espaço pessoal pedido. */
  private async insert(
    ministry: NewPersonalSpace,
    kind: MinistryKind,
    musicianRole: string | null,
  ): Promise<Ministry | undefined> {
    // One PostgreSQL statement commits the ministry, roles, grants and creator membership together.
    const created = await this.db.query<Ministry>(
      `WITH new_ministry AS (
         INSERT INTO ministries (name, created_by, kind) VALUES ($1, $2, $6)
         ON CONFLICT (created_by) WHERE kind = 'personal' DO NOTHING
         RETURNING id, name, kind
       ), new_roles AS (
         INSERT INTO ministry_roles (ministry_id, name)
         SELECT new_ministry.id, role.name
         FROM new_ministry CROSS JOIN (VALUES ($3::text), ($4::text)) AS role(name)
         WHERE role.name IS NOT NULL
         RETURNING id, ministry_id, name
       ), initial_permissions AS (
         INSERT INTO role_permissions (role_id, capability)
         SELECT id, unnest($5::text[]) FROM new_roles WHERE name = $3
       ), first_member AS (
         INSERT INTO ministry_members (ministry_id, user_id, role_id)
         SELECT ministry_id, $2, id FROM new_roles WHERE name = $3
       )
       SELECT id, name, kind FROM new_ministry`,
      [
        ministry.name,
        ministry.createdBy,
        ministry.coordinatorRole,
        musicianRole,
        [...ministry.coordinatorCapabilities],
        kind,
      ],
    );
    return created.rows[0];
  }

  async summariesOf(userId: string): Promise<MinistrySummary[]> {
    const { rows } = await this.db.query<MinistrySummary>(
      `SELECT jsonb_build_object('id', ministry.id, 'name', ministry.name, 'kind', ministry.kind) AS ministry,
              role.name AS "roleName",
              ARRAY(SELECT capability FROM role_permissions WHERE role_id = role.id ORDER BY array_position($2::text[], capability)) AS capabilities,
              (SELECT count(*)::integer FROM ministry_members
               WHERE ministry_id = ministry.id AND status = 'active') AS "memberCount"
       FROM ministry_members membership
       JOIN ministries ministry ON ministry.id = membership.ministry_id
       JOIN ministry_roles role ON role.id = membership.role_id AND role.ministry_id = ministry.id
       WHERE membership.user_id = $1 AND membership.status = 'active'
       ORDER BY ministry.kind = 'personal', ministry.name, ministry.id`,
      [userId, [...CAPABILITIES]],
    );
    return rows;
  }
}
