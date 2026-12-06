/** Versões aprovadas antes do registro completo continuam valendo como eram (ADR-014). */
import type { ModerationCase, OfflineManifestDto, SongDetail } from '@missa/api-client';
import type { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness';
import { errorMessage, ministryFixtures } from './ministry-fixtures';
import { item, setlistFixtures } from './setlist-fixtures';

const MIGRATION = '1796468400000_rights-grants';
const LEGACY_EVIDENCE = 'Registro anterior ao modelo completo';

let api: Harness;
let songId = '';
let versionId = '';
const { ministryWith } = ministryFixtures(() => api);
const { createEvent, save, publish } = setlistFixtures(() => api);

async function insertId(database: Pool, sql: string, values: readonly unknown[]) {
  const { rows } = await database.query<{ id: string }>(sql, [...values]);
  return rows[0]?.id ?? '';
}

/** Uma música aprovada como a moderação fazia: só a evidência e a cópia offline. */
async function seedLegacy(database: Pool) {
  const judge = await insertId(
    database,
    `INSERT INTO users (auth_issuer, auth_subject, display_name, email, is_moderator)
     VALUES ('test', 'legacy-judge', 'Moderação antiga', 'antiga@example.test', true) RETURNING id`,
    [],
  );
  songId = await insertId(
    database,
    `INSERT INTO songs (title, artist, status, submitted_by, moments, search_text)
     VALUES ('Canção antiga', 'Autor fictício', 'published', $1, ARRAY['entrance'],
             'cancao antiga autor ficticio') RETURNING id`,
    [judge],
  );
  versionId = await insertId(
    database,
    `INSERT INTO song_versions (song_id, revision, chordpro, original_key, status, created_by)
     VALUES ($1, 1, '[G]Letra fictícia', 'G', 'published', $2) RETURNING id`,
    [songId, judge],
  );
  await database.query(
    `INSERT INTO rights_records (version_id, evidence_ref, offline_allowed, recorded_by)
     VALUES ($1, $2, true, $3)`,
    [versionId, LEGACY_EVIDENCE, judge],
  );
}

beforeAll(async () => {
  api = await startHarness({}, { seedBefore: { migration: MIGRATION, seed: seedLegacy } });
}, 30_000);

afterAll(async () => {
  await api?.stop();
});

describe('a record made before the complete model', () => {
  it('keeps what it had and leaves the new fields empty', async () => {
    const { rows } = await api.database.query(
      `SELECT evidence_ref, grantor, attribution, territory, expires_on, offline_allowed,
              transposition_allowed, pdf_export_allowed
       FROM rights_records WHERE version_id = $1`,
      [versionId],
    );

    expect(rows).toEqual([
      {
        evidence_ref: LEGACY_EVIDENCE,
        grantor: null,
        attribution: null,
        territory: null,
        expires_on: null,
        offline_allowed: true,
        transposition_allowed: false,
        pdf_export_allowed: false,
      },
    ]);
  });

  it('is shown to the moderation as it is, and gives readers no attribution', async () => {
    const judge = await api.signToken('legacy-judge');

    const found = (await (
      await api.request(`/moderation/songs/${songId}`, judge)
    ).json()) as ModerationCase;
    expect(found.rights).toEqual({
      evidence: LEGACY_EVIDENCE,
      grantor: null,
      attribution: null,
      territory: null,
      expiresOn: null,
      uses: { display: true, transposition: false, offline: true, pdfExport: false },
    });
    const detail = (await (await api.request(`/songs/${songId}`, judge)).json()) as SongDetail;
    expect(detail.latest).not.toHaveProperty('attribution');
  });

  it('can still be used in a setlist and downloaded, but not transposed', async () => {
    const { admin, guest, ministry } = await ministryWith('Músicos');
    const event = await createEvent(admin.token, ministry.id);
    const legacy = { songId, versionId };

    const transposed = await save(admin.token, event.id, 1, [item(legacy, 'k1', 'A')]);
    expect(transposed.status).toBe(400);
    expect(await errorMessage(transposed)).toBe('transposition-not-allowed');
    expect((await save(admin.token, event.id, 1, [item(legacy, 'k1', 'G')])).status).toBe(200);
    expect((await publish(admin.token, event.id)).status).toBe(200);

    const response = await api.request(
      `/events/${event.id}/offline-manifest?purpose=download`,
      guest.token,
    );
    const { manifest } = (await response.json()) as { manifest: OfflineManifestDto };
    expect(manifest.items.map((entry) => entry.songVersionId)).toEqual([versionId]);
  });

  it('does not let a new record be incomplete', async () => {
    const other = await api.database.query<{ id: string }>(
      `INSERT INTO song_versions (song_id, revision, chordpro, original_key, status)
       VALUES ($1, 2, '[G]Outra', 'G', 'published') RETURNING id`,
      [songId],
    );

    await expect(
      api.database.query(
        `INSERT INTO rights_records (version_id, evidence_ref, offline_allowed, recorded_by)
         VALUES ($1, 'Sem os campos novos', true, (SELECT id FROM users LIMIT 1))`,
        [other.rows[0]?.id],
      ),
    ).rejects.toThrow(/rights_complete/);
  });
});
