import {
  LITURGICAL_MOMENTS,
  LITURGICAL_SEASONS,
  NO_LINKS,
  SHEET_KINDS,
  SONG_GENRES,
  SONG_THEMES,
  type ArtistRef,
  type ArtistSummary,
  type CatalogSong,
  type SongLinks,
  type SongTagging,
  type SongVersion,
  type VersionOf,
} from '@missa/domain';
import type {
  Page,
  PublishedVersionSummary,
  SongDetail,
  SongListing,
  OtherVersion,
  SongsApi,
} from '../ports';
import { requester, type Send } from './http';
import {
  flag,
  integer,
  listOf,
  nullable,
  oneOf,
  optional,
  optionalMelody,
  record,
  text,
} from './responses';

export const parseMoment = (value: unknown) => oneOf(LITURGICAL_MOMENTS, value);
const parseGenre = (value: unknown) => oneOf(SONG_GENRES, value);
const parseTheme = (value: unknown) => oneOf(SONG_THEMES, value);

/** Respostas e cópias anteriores aos links não trazem o campo. */
export function parseLinks(value: unknown): SongLinks {
  if (value === undefined) return NO_LINKS;
  const links = record(value);
  return { youtube: optional(text)(links.youtube), spotify: optional(text)(links.spotify) };
}

function parseTagging(value: unknown): SongTagging {
  const tags = record(value);
  return {
    moments: listOf(parseMoment)(tags.moments),
    seasons: listOf((season) => oneOf(LITURGICAL_SEASONS, season))(tags.seasons),
    // Respostas e cópias anteriores às categorias não trazem o campo.
    themes: tags.themes === undefined ? [] : listOf(parseTheme)(tags.themes),
    ...(tags.genres === undefined ? {} : { genres: listOf(parseGenre)(tags.genres) }),
  };
}

export function parseSong(value: unknown): CatalogSong {
  const song = record(value);
  const tags = record(song.tags);
  return {
    id: text(song.id),
    title: text(song.title),
    artist: text(song.artist),
    // Respostas e cópias anteriores à tabela de artistas não trazem o campo.
    artists: song.artists === undefined ? [] : listOf(parseArtistRef)(song.artists),
    status: oneOf(['published', 'pending', 'rejected', 'removed'], song.status),
    // Só quem enviou a música e os moderadores recebem este campo.
    ...(song.submittedBy === undefined ? {} : { submittedBy: text(song.submittedBy) }),
    // Respostas e cópias anteriores aos gêneros não trazem o campo.
    tags: { genres: [], ...parseTagging(tags), celebrations: listOf(text)(tags.celebrations) },
    links: parseLinks(song.links),
    ...(song.versionOf === undefined ? {} : { versionOf: parseVersionOf(song.versionOf) }),
  };
}

function parseVersionOf(value: unknown): VersionOf {
  const versionOf = record(value);
  return {
    kind: oneOf(SHEET_KINDS, versionOf.kind),
    main: nullable((item) => {
      const main = record(item);
      return { id: text(main.id), title: text(main.title), artist: text(main.artist) };
    })(versionOf.main),
  };
}

function parseOtherVersion(value: unknown): OtherVersion {
  const version = record(value);
  return {
    songId: text(version.songId),
    title: text(version.title),
    artist: text(version.artist),
    principal: flag(version.principal),
    kind: oneOf(SHEET_KINDS, version.kind),
    originalKey: text(version.originalKey),
  };
}

export function parseVersion(value: unknown): SongVersion {
  const version = record(value);
  return {
    id: text(version.id),
    songId: text(version.songId),
    revision: integer(version.revision),
    chordPro: text(version.chordPro),
    originalKey: text(version.originalKey),
    ...optionalMelody(version),
    createdAt: text(version.createdAt),
    status: oneOf(['published', 'pending', 'rejected'], version.status),
    ...(version.rejectionReason === undefined
      ? {}
      : { rejectionReason: text(version.rejectionReason) }),
    ...(version.proposedLinks === undefined
      ? {}
      : { proposedLinks: parseLinks(version.proposedLinks) }),
    ...(version.proposedArtists === undefined
      ? {}
      : { proposedArtists: listOf(text)(version.proposedArtists) }),
    ...(version.proposedTags === undefined
      ? {}
      : { proposedTags: parseTagging(version.proposedTags) }),
  };
}

function parseDetail(value: unknown): SongDetail {
  const detail = record(value);
  return {
    song: parseSong(detail.song),
    versions: listOf(parseVersion)(detail.versions),
    latest: parseVersion(detail.latest),
    proposed: nullable(parseVersion)(detail.proposed),
    canPropose: flag(detail.canPropose),
    rejected: nullable(parseVersion)(detail.rejected),
    reportedByMe: flag(detail.reportedByMe),
    // Só um servidor anterior às versões não as traz.
    otherVersions:
      detail.otherVersions === undefined ? [] : listOf(parseOtherVersion)(detail.otherVersions),
  };
}

function parseCurrent(value: unknown): PublishedVersionSummary {
  const current = record(value);
  return { originalKey: text(current.originalKey), revision: integer(current.revision) };
}

function parseListing(value: unknown): SongListing {
  const { current } = record(value);
  const song = parseSong(value);
  return current === undefined ? song : { ...song, current: parseCurrent(current) };
}

function parsePage(value: unknown): Page<SongListing> {
  const page = record(value);
  return {
    items: listOf(parseListing)(page.items),
    page: integer(page.page),
    pageSize: integer(page.pageSize),
    total: integer(page.total),
  };
}

function parseArtistRef(value: unknown): ArtistRef {
  const artist = record(value);
  return { id: text(artist.id), name: text(artist.name) };
}

function parseArtist(value: unknown): ArtistSummary {
  const artist = record(value);
  return { ...parseArtistRef(artist), songCount: integer(artist.songCount) };
}

function parseArtistPage(value: unknown): Page<ArtistSummary> {
  const page = record(value);
  return {
    items: listOf(parseArtist)(page.items),
    page: integer(page.page),
    pageSize: integer(page.pageSize),
    total: integer(page.total),
  };
}

const segment = encodeURIComponent;
const songPath = (songId: string) => `/songs/${segment(songId)}`;

export function createHttpSongsApi(send: Send): SongsApi {
  const ask = requester(send);
  return {
    search: ({ query, artistId, moment, season, theme, genre, page, pageSize }) =>
      ask(
        `/songs?query=${segment(query)}${moment ? `&moment=${moment}` : ''}${
          season ? `&season=${season}` : ''
        }${theme ? `&theme=${theme}` : ''}${genre ? `&genre=${genre}` : ''}${
          artistId ? `&artistId=${segment(artistId)}` : ''
        }&page=${page}&pageSize=${pageSize}`,
        parsePage,
      ),
    artists: ({ query, page, pageSize }) =>
      ask(`/artists?query=${segment(query)}&page=${page}&pageSize=${pageSize}`, parseArtistPage),
    artist: (artistId) => ask(`/artists/${segment(artistId)}`, parseArtist),
    get: (songId) => ask(songPath(songId), parseDetail),
    getVersion: (songId, versionId) =>
      ask(`${songPath(songId)}/versions/${segment(versionId)}`, parseVersion),
    submit: ({
      title,
      artists,
      chordPro,
      originalKey,
      melody,
      moments,
      seasons = [],
      themes = [],
      genres = [],
      links = NO_LINKS,
      versionOf,
    }) =>
      ask(
        '/songs/submissions',
        parseSong,
        {
          method: 'POST',
          body: {
            title,
            artists,
            chordPro,
            originalKey,
            ...(melody ? { melody } : {}),
            moments,
            seasons,
            themes,
            genres,
            links,
            ...(versionOf ? { versionOf: { songId: versionOf.songId, kind: versionOf.kind } } : {}),
          },
        },
        201,
      ),
    proposeVersion: (songId, { chordPro, originalKey, melody, links, tags, artists }) =>
      ask(
        `${songPath(songId)}/versions`,
        parseVersion,
        {
          method: 'POST',
          body: {
            chordPro,
            originalKey,
            ...(melody ? { melody } : {}),
            ...(artists ? { artists } : {}),
            ...(links ? { links } : {}),
            ...(tags ? { tags } : {}),
          },
        },
        201,
      ),
    report: (songId, reason) =>
      ask(
        `${songPath(songId)}/reports`,
        () => undefined,
        { method: 'POST', body: { reason } },
        204,
      ),
  };
}
