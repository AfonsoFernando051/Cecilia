import type { PublishedVersionSummary, SongListing } from '@missa/api-client';
import { artistCredit, artistKey, escapeRegExp, normalizeSearchText } from '@missa/domain';
import type {
  ArtistSummary,
  CatalogSong,
  LiturgicalMoment,
  MediaProvider,
  MelodyRange,
  SongLinks,
  SongTagging,
  SongTags,
  SongVersion,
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
  moments, seasons, themes, celebrations, youtube_url AS youtube, spotify_url AS spotify,
  COALESCE((SELECT json_agg(json_build_object('id', artist.id, 'name', artist.name)
                            ORDER BY credit.position)
            FROM song_artists credit JOIN artists artist ON artist.id = credit.artist_id
            WHERE credit.song_id = songs.id), '[]'::json) AS artists`;
/** As marcações propostas vêm juntas ou nenhuma (ver a migração). */
const PROPOSED_TAGS = `CASE WHEN version.proposed_moments IS NULL THEN NULL
  ELSE json_build_object('moments', version.proposed_moments,
                         'seasons', version.proposed_seasons,
                         'themes', version.proposed_themes) END AS "proposedTags"`;
/** As duas notas vêm juntas ou nenhuma (ver a migração). */
export const MELODY = `CASE WHEN version.melody_lowest IS NULL THEN NULL
  ELSE json_build_object('lowest', version.melody_lowest,
                         'highest', version.melody_highest) END AS melody`;
const VERSION_COLUMNS = `version.id, version.song_id AS "songId", version.kind, version.revision,
  version.chordpro AS "chordPro", version.original_key AS "originalKey", ${MELODY}, version.status,
  version.rejection_reason AS "rejectionReason", version.created_at AS "createdAt",
  version.proposed_artists AS "proposedArtists", version.proposed_youtube_url AS "proposedYoutube",
  version.proposed_spotify_url AS "proposedSpotify", ${PROPOSED_TAGS}`;

/** A maior revisão publicada da cifra completa: a mesma que `splitVersions` entrega como atual. */
const CURRENT_VERSION = `(SELECT json_build_object('originalKey', version.original_key,
                                  'revision', version.revision)
   FROM song_versions version
   WHERE version.song_id = songs.id AND version.status = 'published'
     AND version.kind = 'complete'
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

type SongRow = Omit<CatalogSong, 'submittedBy' | 'tags' | 'links'> &
  CatalogSong['tags'] &
  CatalogSong['links'] & { readonly submittedBy: string | null };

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
  const { submittedBy, moments, seasons, themes, celebrations, youtube, spotify, ...song } = row;
  return {
    ...song,
    ...(submittedBy ? { submittedBy } : {}),
    tags: { moments, seasons, themes, celebrations },
    links: { youtube, spotify },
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
          spotify_url)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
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
         melody_highest, kind)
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
        version.kind,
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
        SELECT 1 FROM song_artists credit WHERE credit.song_id = songs.id AND credit.artist_id = $5))`;
    const filters = [
      term,
      search.moment ?? null,
      search.season ?? null,
      search.theme ?? null,
      search.artistId ?? null,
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
       ORDER BY CASE WHEN search_text ~ $8 THEN 0
                     WHEN search_text ~ $9 THEN 1
                     WHEN search_text LIKE $1 || '%' THEN 2
                     WHEN search_text ~ $10 THEN 3 ELSE 4 END,
                search_text, id
       LIMIT $6 OFFSET $7`,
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

  async saveSongTags(songId: string, { moments, seasons, themes }: SongTags): Promise<void> {
    await this.db.query('UPDATE songs SET moments = $2, seasons = $3, themes = $4 WHERE id = $1', [
      songId,
      moments,
      seasons,
      themes,
    ]);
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
