import type { RecordedRights } from '@missa/api-client';
import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database';
import type { Queryable } from '../../database/database';
import type { RightsRecord, RightsRecords } from '../application/ports';

@Injectable()
export class PostgresRightsRecords implements RightsRecords {
  constructor(@Inject(Database) private readonly db: Queryable) {}

  async insert(record: RightsRecord): Promise<void> {
    const { rights } = record;
    await this.db.query(
      `INSERT INTO rights_records
         (version_id, evidence_ref, grantor, attribution, territory, expires_on,
          offline_allowed, transposition_allowed, pdf_export_allowed, recorded_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        record.versionId,
        rights.evidence,
        rights.grantor,
        rights.attribution,
        [...rights.territory],
        rights.expiresOn,
        rights.uses.offline,
        rights.uses.transposition,
        rights.uses.pdfExport,
        record.recordedBy,
      ],
    );
  }

  async find(versionId: string): Promise<RecordedRights | null> {
    const { rows } = await this.db.query<{
      evidence: string;
      grantor: string | null;
      attribution: string | null;
      territory: string[] | null;
      expiresOn: string | null;
      offline: boolean;
      transposition: boolean;
      pdfExport: boolean;
    }>(
      `SELECT evidence_ref AS evidence, grantor, attribution, territory,
              to_char(expires_on, 'YYYY-MM-DD') AS "expiresOn",
              offline_allowed AS offline, transposition_allowed AS transposition,
              pdf_export_allowed AS "pdfExport"
       FROM rights_records WHERE version_id = $1`,
      [versionId],
    );
    const row = rows[0];
    if (!row) return null;
    const { offline, transposition, pdfExport, ...rest } = row;
    return { ...rest, uses: { display: true, transposition, offline, pdfExport } };
  }
}
