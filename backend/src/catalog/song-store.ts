import { normalizeSearchText } from '@missa/domain';
import type { CatalogSong, LiturgicalMoment, LiturgicalSeason, SongVersion } from '@missa/domain';
import type { Queryable } from '../database/database';

const SONG_COLUMNS = `id, title, artist, status, submitted_by AS "submittedBy",
  moments, seasons, celebrations`;
const VERSION_COLUMNS = `version.id, version.song_id AS "songId", version.revision,
  version.chordpro AS "chordPro", version.original_key AS "originalKey", version.status,
  version.rejection_reason AS "rejectionReason", version.created_at AS "createdAt",
  rights.attribution`;
/** Versões com a atribuição da autorização, quando há. */
const VERSIONS = `song_versions version LEFT JOIN rights_records rights ON rights.version_id = version.id`;

type SongRow = Omit<CatalogSong, 'submittedBy' | 'tags'> &
  CatalogSong['tags'] & { readonly submittedBy: string | null };

type VersionRow = Omit<SongVersion, 'createdAt' | 'rejectionReason' | 'attribution'> & {
  readonly createdAt: Date;
  readonly rejectionReason: string | null;
  readonly attribution: string | null;
};

function toSong({ submittedBy, moments, seasons, celebrations, ...song }: SongRow): CatalogSong {
  return {
    ...song,
    ...(submittedBy ? { submittedBy } : {}),
    tags: { moments, seasons, celebrations },
  };
}

function toVersion({
  createdAt,
  rejectionReason,
  attribution,
  ...version
}: VersionRow): SongVersion {
  return {
    ...version,
    createdAt: createdAt.toISOString(),
    ...(rejectionReason ? { rejectionReason } : {}),
    ...(attribution ? { attribution } : {}),
  };
}

export async function findSong(db: Queryable, songId: string): Promise<CatalogSong | null> {
  const { rows } = await db.query<SongRow>(`SELECT ${SONG_COLUMNS} FROM songs WHERE id = $1`, [
    songId,
  ]);
  return rows[0] ? toSong(rows[0]) : null;
}

/** Trava a música até o fim da transação: propostas e denúncias entram em fila. */
export async function lockSong(tx: Queryable, songId: string): Promise<CatalogSong | null> {
  const { rows } = await tx.query<SongRow>(
    `SELECT ${SONG_COLUMNS} FROM songs WHERE id = $1 FOR UPDATE`,
    [songId],
  );
  return rows[0] ? toSong(rows[0]) : null;
}

export async function listVersions(db: Queryable, songId: string): Promise<SongVersion[]> {
  const { rows } = await db.query<VersionRow>(
    `SELECT ${VERSION_COLUMNS} FROM ${VERSIONS} WHERE version.song_id = $1 ORDER BY version.revision`,
    [songId],
  );
  return rows.map(toVersion);
}

export interface NewSong {
  readonly title: string;
  readonly artist: string;
  readonly moments: readonly LiturgicalMoment[];
  readonly submittedBy: string;
}

export async function insertSong(tx: Queryable, song: NewSong): Promise<CatalogSong> {
  const { rows } = await tx.query<SongRow>(
    `INSERT INTO songs (title, artist, moments, submitted_by, search_text)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING ${SONG_COLUMNS}`,
    [
      song.title,
      song.artist,
      [...new Set(song.moments)],
      song.submittedBy,
      normalizeSearchText(`${song.title} ${song.artist}`),
    ],
  );
  if (!rows[0]) throw new Error('Created song could not be loaded');
  return toSong(rows[0]);
}

export interface NewVersion {
  readonly songId: string;
  readonly revision: number;
  readonly chordPro: string;
  readonly originalKey: string;
  readonly createdBy: string;
}

export async function insertVersion(tx: Queryable, version: NewVersion): Promise<SongVersion> {
  const { rows } = await tx.query<VersionRow>(
    `INSERT INTO song_versions (song_id, revision, chordpro, original_key, created_by)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, song_id AS "songId", revision, chordpro AS "chordPro",
       original_key AS "originalKey", status, rejection_reason AS "rejectionReason",
       created_at AS "createdAt", NULL::text AS attribution`,
    [version.songId, version.revision, version.chordPro, version.originalKey, version.createdBy],
  );
  if (!rows[0]) throw new Error('Created version could not be loaded');
  return toVersion(rows[0]);
}

export interface PublishedSearch {
  readonly query: string;
  readonly moment?: LiturgicalMoment | undefined;
  readonly season?: LiturgicalSeason | undefined;
  readonly limit: number;
  readonly offset: number;
}

/** Só músicas publicadas (BR04); o texto digitado é literal, sem curingas. */
export async function searchPublished(db: Queryable, search: PublishedSearch) {
  const term = normalizeSearchText(search.query).replace(/[\\%_]/g, '\\$&');
  const where = `status = 'published'
    AND search_text LIKE '%' || $1 || '%'
    AND ($2::text IS NULL OR $2 = ANY (moments))
    AND ($3::text IS NULL OR $3 = ANY (seasons))`;
  const filters = [term, search.moment ?? null, search.season ?? null];
  const counted = await db.query<{ total: number }>(
    `SELECT count(*)::integer AS total FROM songs WHERE ${where}`,
    filters,
  );
  const { rows } = await db.query<SongRow>(
    `SELECT ${SONG_COLUMNS} FROM songs WHERE ${where}
     ORDER BY search_text, id LIMIT $4 OFFSET $5`,
    [...filters, search.limit, search.offset],
  );
  return { items: rows.map(toSong), total: counted.rows[0]?.total ?? 0 };
}

export async function findSongs(db: Queryable, songIds: readonly string[]) {
  const { rows } = await db.query<SongRow>(
    `SELECT ${SONG_COLUMNS} FROM songs WHERE id = ANY ($1::uuid[])`,
    [[...new Set(songIds)]],
  );
  return new Map(rows.map((row) => [row.id, toSong(row)]));
}

export async function findSongIdOfVersion(db: Queryable, versionId: string) {
  const { rows } = await db.query<{ songId: string }>(
    'SELECT song_id AS "songId" FROM song_versions WHERE id = $1',
    [versionId],
  );
  return rows[0]?.songId ?? null;
}

/** Em moderação, de músicas que não foram retiradas; primeiro a que espera há mais tempo. */
export async function listPendingVersions(db: Queryable): Promise<SongVersion[]> {
  const { rows } = await db.query<VersionRow>(
    `SELECT ${VERSION_COLUMNS} FROM ${VERSIONS}
     WHERE version.status = 'pending'
       AND version.song_id IN (SELECT id FROM songs WHERE status <> 'removed')
     ORDER BY version.created_at, version.id`,
    [],
  );
  return rows.map(toVersion);
}

export async function updateSongStatus(tx: Queryable, { id, status }: CatalogSong) {
  await tx.query('UPDATE songs SET status = $2 WHERE id = $1', [id, status]);
}

/** Só a situação muda; o conteúdo de uma versão é imutável (BR06). */
export async function updateVersionStatus(tx: Queryable, version: SongVersion) {
  await tx.query('UPDATE song_versions SET status = $2, rejection_reason = $3 WHERE id = $1', [
    version.id,
    version.status,
    version.rejectionReason ?? null,
  ]);
}

export async function listPublishedForMoment(db: Queryable, moment: LiturgicalMoment) {
  const { rows } = await db.query<SongRow>(
    `SELECT ${SONG_COLUMNS} FROM songs WHERE status = 'published' AND $1 = ANY (moments)`,
    [moment],
  );
  return rows.map(toSong);
}
