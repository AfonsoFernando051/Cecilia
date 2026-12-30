import type { OtherVersion, PublishedVersionSummary, SongListing } from '@missa/api-client';
import { artistCredit, artistKey, escapeRegExp, normalizeSearchText } from '@missa/domain';
import type {
  ArtistSummary,
  CatalogSong,
  GroupChange,
  GroupMember,
  LiturgicalMoment,
  MediaProvider,
  MelodyRange,
  SongLinks,
  SongTagging,
  SongTags,
  SongVersion,
  VersionOf,
} from '@missa/domain';
import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database';
import type { Queryable } from '../../database/database';
import type {
  LinkGapRepository,
  NewSong,
  NewVersion,
  PublishedSearch,
  SongRepository,
} from '../application/ports';

const SONG_COLUMNS = `id, title, artist, status, submitted_by AS "submittedBy",
  moments, seasons, themes, genres, celebrations, youtube_url AS youtube, spotify_url AS spotify,
  COALESCE((SELECT json_agg(json_build_object('id', artist.id, 'name', artist.name)
                            ORDER BY credit.position)
            FROM song_artists credit JOIN artists artist ON artist.id = credit.artist_id
            WHERE credit.song_id = songs.id), '[]'::json) AS artists,
  CASE WHEN main_song_id IS NOT NULL THEN json_build_object(
    'kind', version_kind,
    'main', (SELECT json_build_object('id', main.id, 'title', main.title, 'artist', main.artist)
             FROM songs main WHERE main.id = songs.main_song_id AND main.status = 'published')
  ) END AS "versionOf"`;
/**
 * As marcações propostas vêm juntas ou nenhuma (ver a migração); só os gêneros faltam nas propostas
 * anteriores a eles, e então saem do objeto.
 */
const PROPOSED_TAGS = `CASE WHEN version.proposed_moments IS NULL THEN NULL
  ELSE json_strip_nulls(json_build_object('moments', version.proposed_moments,
                         'seasons', version.proposed_seasons,
                         'themes', version.proposed_themes,
                         'genres', version.proposed_genres)) END AS "proposedTags"`;
/** As duas notas vêm juntas ou nenhuma (ver a migração). */
export const MELODY = `CASE WHEN version.melody_lowest IS NULL THEN NULL
  ELSE json_build_object('lowest', version.melody_lowest,
                         'highest', version.melody_highest) END AS melody`;
const VERSION_COLUMNS = `version.id, version.song_id AS "songId", version.revision,
  version.chordpro AS "chordPro", version.original_key AS "originalKey", ${MELODY}, version.status,
  version.rejection_reason AS "rejectionReason", version.created_at AS "createdAt",
  version.proposed_artists AS "proposedArtists", version.proposed_youtube_url AS "proposedYoutube",
  version.proposed_spotify_url AS "proposedSpotify", ${PROPOSED_TAGS}`;

/** A maior revisão publicada: a mesma que `splitVersions` entrega como atual. */
const CURRENT_VERSION = `(SELECT json_build_object('originalKey', version.original_key,
                                  'revision', version.revision)
   FROM song_versions version
   WHERE version.song_id = songs.id AND version.status = 'published'
   ORDER BY version.revision DESC LIMIT 1) AS current`;

/** Artistas com ao menos uma música publicada e quantas têm (BR04); quem usa filtra e ordena. */
const PUBLISHED_ARTISTS = `SELECT artist.id, artist.name, count(*)::integer AS "songCount"
  FROM artists artist
  JOIN song_artists credit ON credit.artist_id = artist.id
  JOIN songs song ON song.id = credit.song_id AND song.status = 'published'
  GROUP BY artist.id`;

const LINK_COLUMN: Readonly<Record<MediaProvider, string>> = {
  youtube: 'youtube_url',
  spotify: 'spotify_url',
};

type SongRow = Omit<CatalogSong, 'submittedBy' | 'tags' | 'links' | 'versionOf'> &
  CatalogSong['tags'] &
  CatalogSong['links'] & {
    readonly submittedBy: string | null;
    readonly versionOf: VersionOf | null;
  };

type ListingRow = SongRow & { readonly current: PublishedVersionSummary | null };

type VersionRow = Omit<
  SongVersion,
  'createdAt' | 'melody' | 'rejectionReason' | 'proposedLinks' | 'proposedTags' | 'proposedArtists'
> & {
  readonly createdAt: Date;
  readonly melody: MelodyRange | null;
  readonly rejectionReason: string | null;
  readonly proposedYoutube: string | null;
  readonly proposedSpotify: string | null;
  readonly proposedArtists: string[] | null;
  readonly proposedTags: SongTagging | null;
};

function toSong(row: SongRow): CatalogSong {
  const {
    submittedBy,
    moments,
    seasons,
    themes,
    genres,
    celebrations,
    youtube,
    spotify,
    versionOf,
    ...song
  } = row;
  return {
    ...song,
    ...(submittedBy ? { submittedBy } : {}),
    tags: { moments, seasons, themes, genres, celebrations },
    links: { youtube, spotify },
    ...(versionOf ? { versionOf } : {}),
  };
}

function toListing({ current, ...row }: ListingRow): SongListing {
  return { ...toSong(row), ...(current ? { current } : {}) };
}

function toVersion({
  createdAt,
  melody,
  rejectionReason,
  proposedYoutube,
  proposedSpotify,
  proposedArtists,
  proposedTags,
  ...version
}: VersionRow): SongVersion {
  return {
    ...version,
    createdAt: createdAt.toISOString(),
    ...(melody ? { melody } : {}),
    ...(rejectionReason ? { rejectionReason } : {}),
    ...(proposedYoutube || proposedSpotify
      ? { proposedLinks: { youtube: proposedYoutube, spotify: proposedSpotify } }
      : {}),
    ...(proposedArtists ? { proposedArtists } : {}),
    ...(proposedTags ? { proposedTags } : {}),
  };
}

@Injectable()
export class PostgresSongs implements SongRepository, LinkGapRepository {
  constructor(@Inject(Database) private readonly db: Queryable) {}

  async find(songId: string): Promise<CatalogSong | null> {
    const { rows } = await this.db.query<SongRow>(
      `SELECT ${SONG_COLUMNS} FROM songs WHERE id = $1`,
      [songId],
    );
    return rows[0] ? toSong(rows[0]) : null;
  }

  async lock(songId: string): Promise<CatalogSong | null> {
    const { rows } = await this.db.query<SongRow>(
      `SELECT ${SONG_COLUMNS} FROM songs WHERE id = $1 FOR UPDATE`,
      [songId],
    );
    return rows[0] ? toSong(rows[0]) : null;
  }

  async findMany(songIds: readonly string[]): Promise<Map<string, CatalogSong>> {
    const { rows } = await this.db.query<SongRow>(
      `SELECT ${SONG_COLUMNS} FROM songs WHERE id = ANY ($1::uuid[])`,
      [[...new Set(songIds)]],
    );
    return new Map(rows.map((row) => [row.id, toSong(row)]));
  }

  async versionsOf(songId: string): Promise<SongVersion[]> {
    const { rows } = await this.db.query<VersionRow>(
      `SELECT ${VERSION_COLUMNS} FROM song_versions version WHERE version.song_id = $1 ORDER BY version.revision`,
      [songId],
    );
    return rows.map(toVersion);
  }

  async songIdOfVersion(versionId: string): Promise<string | null> {
    const { rows } = await this.db.query<{ songId: string }>(
      'SELECT song_id AS "songId" FROM song_versions WHERE id = $1',
      [versionId],
    );
    return rows[0]?.songId ?? null;
  }

  async creatorsOf(versionIds: readonly string[]): Promise<Map<string, string>> {
    if (versionIds.length === 0) return new Map();
    const { rows } = await this.db.query<{ id: string; createdBy: string }>(
      `SELECT id, created_by AS "createdBy" FROM song_versions
       WHERE id = ANY($1::uuid[]) AND created_by IS NOT NULL`,
      [[...new Set(versionIds)]],
    );
    return new Map(rows.map(({ id, createdBy }) => [id, createdBy]));
  }

  async pendingVersions(): Promise<SongVersion[]> {
    const { rows } = await this.db.query<VersionRow>(
      `SELECT ${VERSION_COLUMNS} FROM song_versions version
       WHERE version.status = 'pending'
         AND version.song_id IN (SELECT id FROM songs WHERE status <> 'removed')
       ORDER BY version.created_at, version.id`,
      [],
    );
    return rows.map(toVersion);
  }

  async lockGroups(): Promise<void> {
    await this.db.query("SELECT pg_advisory_xact_lock(hashtext('song-groups'))", []);
  }

  async groupMembers(songIds: readonly string[]): Promise<GroupMember[]> {
    const { rows } = await this.db.query<GroupMember>(
      `WITH mains AS (SELECT COALESCE(main_song_id, id) AS id FROM songs WHERE id = ANY ($1::uuid[]))
       SELECT id, main_song_id AS "mainId" FROM songs
       WHERE id IN (SELECT id FROM mains) OR main_song_id IN (SELECT id FROM mains)
       ORDER BY id`,
      [songIds],
    );
    return rows;
  }

  async saveGroupChanges(changes: readonly GroupChange[]): Promise<void> {
    for (const { songId, main } of changes) {
      await this.db.query(
        `UPDATE songs SET main_song_id = $2::uuid,
           version_kind = CASE WHEN $2::uuid IS NULL THEN NULL
                               ELSE COALESCE($3::text, version_kind) END
         WHERE id = $1`,
        [songId, main?.id ?? null, main?.kind ?? null],
      );
    }
  }

  async otherVersions(songId: string): Promise<OtherVersion[]> {
    const { rows } = await this.db.query<OtherVersion>(
      `WITH main AS (SELECT COALESCE(main_song_id, id) AS id FROM songs WHERE id = $1)
       SELECT song.id AS "songId", song.title, song.artist,
         song.main_song_id IS NULL AS principal,
         COALESCE(song.version_kind, 'complete') AS kind, sheet.original_key AS "originalKey"
       FROM main
       JOIN songs song ON song.id = main.id OR song.main_song_id = main.id
       JOIN LATERAL (
         SELECT version.original_key FROM song_versions version
         WHERE version.song_id = song.id AND version.status = 'published'
         ORDER BY version.revision DESC LIMIT 1
       ) sheet ON true
       WHERE song.id <> $1 AND song.status = 'published'
       ORDER BY principal DESC, song.artist, song.title, song.id`,
      [songId],
    );
    return rows;
  }

  async insertSong(song: NewSong): Promise<CatalogSong> {
    const created = await this.insertSongRow(song);
    await this.linkArtists(created.id, song.artists);
    const { rows } = await this.db.query<SongRow>(
      `SELECT ${SONG_COLUMNS} FROM songs WHERE id = $1`,
      [created.id],
    );
    if (!rows[0]) throw new Error('Created song could not be loaded');
    return toSong(rows[0]);
  }

  async saveSongArtists(song: CatalogSong, names: readonly string[]): Promise<void> {
    const credit = artistCredit(names);
    await this.db.query('DELETE FROM song_artists WHERE song_id = $1', [song.id]);
    await this.linkArtists(song.id, names);
    await this.db.query('UPDATE songs SET artist = $2, search_text = $3 WHERE id = $1', [
      song.id,
      credit,
      normalizeSearchText(`${song.title} ${credit}`),
    ]);
  }

  private async linkArtists(songId: string, names: readonly string[]): Promise<void> {
    const artistIds = await this.artistIds(names);
    await this.db.query(
      `INSERT INTO song_artists (song_id, artist_id, position)
       SELECT $1::uuid, id, position - 1 FROM unnest($2::uuid[]) WITH ORDINALITY AS credit(id, position)`,
      [songId, artistIds],
    );
  }

  /** Acha o artista pela chave do nome ou o cria; devolve os ids na ordem dos nomes. */
  private async artistIds(names: readonly string[]): Promise<string[]> {
    const ids: string[] = [];
    for (const name of names) {
      const { rows } = await this.db.query<{ id: string }>(
        `INSERT INTO artists (name, search_key) VALUES ($1, $2)
         ON CONFLICT (search_key) DO UPDATE SET search_key = EXCLUDED.search_key
         RETURNING id`,
        [name, artistKey(name)],
      );
      if (!rows[0]) throw new Error('Artist could not be saved');
      ids.push(rows[0].id);
    }
    return ids;
  }

  private async insertSongRow(song: NewSong): Promise<{ id: string }> {
    const { rows } = await this.db.query<{ id: string }>(
      `INSERT INTO songs
         (title, artist, moments, seasons, themes, submitted_by, search_text, youtube_url,
          spotify_url, genres)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING id`,
      [
        song.title,
        song.artist,
        [...new Set(song.moments)],
        [...new Set(song.seasons)],
        [...new Set(song.themes)],
        song.submittedBy,
        normalizeSearchText(`${song.title} ${song.artist}`),
        song.links.youtube,
        song.links.spotify,
        song.genres,
      ],
    );
    if (!rows[0]) throw new Error('Created song could not be loaded');
    return rows[0];
  }

  async insertVersion(version: NewVersion): Promise<SongVersion> {
    const { rows } = await this.db.query<VersionRow>(
      `INSERT INTO song_versions AS version (song_id, revision, chordpro, original_key,
         created_by, proposed_youtube_url, proposed_spotify_url, proposed_moments,
         proposed_seasons, proposed_themes, proposed_artists, melody_lowest,
         melody_highest, proposed_genres)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
       RETURNING ${VERSION_COLUMNS}`,
      [
        version.songId,
        version.revision,
        version.chordPro,
        version.originalKey,
        version.createdBy,
        version.links?.youtube ?? null,
        version.links?.spotify ?? null,
        version.tags?.moments ?? null,
        version.tags?.seasons ?? null,
        version.tags?.themes ?? null,
        version.artists ?? null,
        version.melody?.lowest ?? null,
        version.melody?.highest ?? null,
        version.tags?.genres ?? null,
      ],
    );
    if (!rows[0]) throw new Error('Created version could not be loaded');
    return toVersion(rows[0]);
  }

  async searchPublished(search: PublishedSearch) {
    const term = normalizeSearchText(search.query).replace(/[\\%_]/g, '\\$&');
    const where = `status = 'published'
      AND search_text LIKE '%' || $1 || '%'
      AND ($2::text IS NULL OR $2 = ANY (moments))
      AND ($3::text IS NULL OR $3 = ANY (seasons))
      AND ($4::text IS NULL OR $4 = ANY (themes))
      AND ($5::uuid IS NULL OR EXISTS (
        SELECT 1 FROM song_artists credit WHERE credit.song_id = songs.id AND credit.artist_id = $5))
      AND ($6::text IS NULL OR $6 = ANY (genres))`;
    const filters = [
      term,
      search.moment ?? null,
      search.season ?? null,
      search.theme ?? null,
      search.artistId ?? null,
      search.genre ?? null,
    ];
    const counted = await this.db.query<{ total: number }>(
      `SELECT count(*)::integer AS total FROM songs WHERE ${where}`,
      filters,
    );
    // O melhor encontro primeiro, como em `searchMatch` (RF06): a palavra inteira no começo, a
    // palavra inteira em outro lugar, o começo de uma palavra no começo, o começo de uma palavra
    // em outro lugar e, por último, o termo dentro de uma palavra ("senhor" em "monsenhor").
    const pattern = escapeRegExp(normalizeSearchText(search.query));
    const edge = '[^[:alnum:]]';
    const { rows } = await this.db.query<ListingRow>(
      `SELECT ${SONG_COLUMNS}, ${CURRENT_VERSION} FROM songs WHERE ${where}
       ORDER BY CASE WHEN search_text ~ $9 THEN 0
                     WHEN search_text ~ $10 THEN 1
                     WHEN search_text LIKE $1 || '%' THEN 2
                     WHEN search_text ~ $11 THEN 3 ELSE 4 END,
                search_text, id
       LIMIT $7 OFFSET $8`,
      [
        ...filters,
        search.limit,
        search.offset,
        `^${pattern}($|${edge})`,
        `${edge}${pattern}($|${edge})`,
        `(^|${edge})${pattern}`,
      ],
    );
    return { items: rows.map(toListing), total: counted.rows[0]?.total ?? 0 };
  }

  async publishedArtists(): Promise<ArtistSummary[]> {
    const { rows } = await this.db.query<ArtistSummary>(PUBLISHED_ARTISTS, []);
    return rows;
  }

  async publishedArtist(artistId: string): Promise<ArtistSummary | null> {
    const { rows } = await this.db.query<ArtistSummary>(
      `${PUBLISHED_ARTISTS} HAVING artist.id = $1`,
      [artistId],
    );
    return rows[0] ?? null;
  }

  async publishedForMoment(moment: LiturgicalMoment): Promise<CatalogSong[]> {
    const { rows } = await this.db.query<SongRow>(
      `SELECT ${SONG_COLUMNS} FROM songs WHERE status = 'published' AND $1 = ANY (moments)`,
      [moment],
    );
    return rows.map(toSong);
  }

  async saveSongStatus({ id, status }: CatalogSong): Promise<void> {
    await this.db.query('UPDATE songs SET status = $2 WHERE id = $1', [id, status]);
  }

  async saveSongTags(
    songId: string,
    { moments, seasons, themes, genres }: SongTags,
  ): Promise<void> {
    await this.db.query(
      'UPDATE songs SET moments = $2, seasons = $3, themes = $4, genres = $5 WHERE id = $1',
      [songId, moments, seasons, themes, genres],
    );
  }

  async saveSongLinks(songId: string, { youtube, spotify }: SongLinks): Promise<void> {
    await this.db.query('UPDATE songs SET youtube_url = $2, spotify_url = $3 WHERE id = $1', [
      songId,
      youtube,
      spotify,
    ]);
  }

  async missingLink(provider: MediaProvider, afterId: string | null, limit: number) {
    const { rows } = await this.db.query<{ id: string; title: string; artist: string }>(
      `SELECT id, title, artist FROM songs
       WHERE status = 'published' AND ${LINK_COLUMN[provider]} IS NULL
         AND ($1::uuid IS NULL OR id > $1::uuid)
       ORDER BY id LIMIT $2`,
      [afterId, limit],
    );
    return rows;
  }

  async missingLinkIds(provider: MediaProvider): Promise<string[]> {
    const { rows } = await this.db.query<{ id: string }>(
      `SELECT id FROM songs WHERE status = 'published' AND ${LINK_COLUMN[provider]} IS NULL`,
      [],
    );
    return rows.map(({ id }) => id);
  }

  async saveVersionStatus(version: SongVersion): Promise<void> {
    await this.db.query(
      'UPDATE song_versions SET status = $2, rejection_reason = $3 WHERE id = $1',
      [version.id, version.status, version.rejectionReason ?? null],
    );
  }
}
