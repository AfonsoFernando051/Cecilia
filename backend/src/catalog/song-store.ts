import { normalizeSearchText } from '@missa/domain';
import type { CatalogSong, LiturgicalMoment, LiturgicalSeason, SongVersion } from '@missa/domain';
import type { Queryable } from '../database/database';

const SONG_COLUMNS = `id, title, artist, status, submitted_by AS "submittedBy",
  moments, seasons, celebrations`;
const VERSION_COLUMNS = `id, song_id AS "songId", revision, chordpro AS "chordPro",
  original_key AS "originalKey", status, rejection_reason AS "rejectionReason",
  created_at AS "createdAt"`;

type SongRow = Omit<CatalogSong, 'submittedBy' | 'tags'> &
  CatalogSong['tags'] & { readonly submittedBy: string | null };

type VersionRow = Omit<SongVersion, 'createdAt' | 'rejectionReason'> & {
  readonly createdAt: Date;
  readonly rejectionReason: string | null;
};

function toSong({ submittedBy, moments, seasons, celebrations, ...song }: SongRow): CatalogSong {
  return {
    ...song,
    ...(submittedBy ? { submittedBy } : {}),
    tags: { moments, seasons, celebrations },
  };
}

function toVersion({ createdAt, rejectionReason, ...version }: VersionRow): SongVersion {
  return {
    ...version,
    createdAt: createdAt.toISOString(),
    ...(rejectionReason ? { rejectionReason } : {}),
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
    `SELECT ${VERSION_COLUMNS} FROM song_versions WHERE song_id = $1 ORDER BY revision`,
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
     RETURNING ${VERSION_COLUMNS}`,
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
