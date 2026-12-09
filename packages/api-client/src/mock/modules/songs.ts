import {
  canProposeVersion,
  canViewSong,
  canViewVersion,
  checkSongLinks,
  fileReport,
  isSongAuthor,
  findArtists,
  normalizeSearchText,
  SONG_THEMES,
  splitVersions,
  type CatalogSong,
  type SongVersion,
  type User,
  type Viewer,
} from '@missa/domain';
import { ApiError } from '../../errors';
import type { Page, SongDetail, SongSearchInput, SongsApi } from '../../ports';
import type { MockContext } from '../context';
import { copy } from '../database';

const MAX_PAGE_SIZE = 100;

const viewerOf = (user: User): Viewer => ({ userId: user.id, isModerator: user.isModerator });

function matches(song: CatalogSong, input: SongSearchInput): boolean {
  const query = normalizeSearchText(input.query);
  const text = normalizeSearchText(`${song.title} ${song.artist}`);
  return (
    song.status === 'published' &&
    (query === '' || text.includes(query)) &&
    (input.moment === undefined || song.tags.moments.includes(input.moment)) &&
    (input.season === undefined || song.tags.seasons.includes(input.season)) &&
    (input.theme === undefined || song.tags.themes.includes(input.theme)) &&
    (input.artist === undefined || song.artist === input.artist)
  );
}

export function createSongsApi(ctx: MockContext): SongsApi {
  const findEntry = (songId: string) => ctx.db().songs.find((entry) => entry.song.id === songId);
  const publishedSongs = () => (ctx.settings().emptyCatalog ? [] : ctx.db().songs);
  /** A versão publicada leva a atribuição que a autorização exige (DEM-004). */
  const attributed = (version: SongVersion): SongVersion => {
    const attribution = ctx.db().rights.get(version.id)?.attribution;
    return version.status === 'published' && attribution ? { ...version, attribution } : version;
  };

  return {
    async search(input) {
      await ctx.simulate();
      ctx.requireUser();
      const pageSize = Math.min(Math.max(1, input.pageSize), MAX_PAGE_SIZE);
      const page = Math.max(1, input.page);
      const found = publishedSongs()
        .map((entry) => entry.song)
        .filter((song) => matches(song, input))
        .sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'));
      const result: Page<CatalogSong> = {
        items: found.slice((page - 1) * pageSize, page * pageSize),
        page,
        pageSize,
        total: found.length,
      };
      return copy(result);
    },
    async artists(input) {
      await ctx.simulate();
      ctx.requireUser();
      const pageSize = Math.min(Math.max(1, input.pageSize), MAX_PAGE_SIZE);
      const page = Math.max(1, input.page);
      const counts = new Map<string, number>();
      for (const { song } of publishedSongs()) {
        if (song.status === 'published')
          counts.set(song.artist, (counts.get(song.artist) ?? 0) + 1);
      }
      const found = findArtists(
        [...counts].map(([name, songCount]) => ({ name, songCount })),
        input.query,
      );
      return copy({
        items: found.slice((page - 1) * pageSize, page * pageSize),
        page,
        pageSize,
        total: found.length,
      });
    },
    async get(songId) {
      await ctx.simulate();
      const viewer = viewerOf(ctx.requireUser());
      const entry = findEntry(songId);
      // Conteúdo não visível responde como inexistente, sem revelar que existe.
      if (!entry || !canViewSong(entry.song, viewer)) throw new ApiError('not_found');
      const { current, proposed, rejected } = splitVersions(entry.song, entry.versions, viewer);
      const latest = current[current.length - 1];
      if (!latest) throw new ApiError('not_found');
      const detail: SongDetail = {
        song: entry.song,
        versions: current.map(attributed),
        latest: attributed(latest),
        proposed,
        canPropose: canProposeVersion(entry.song, entry.versions, viewer),
        rejected,
        reportedByMe: ctx
          .db()
          .reports.some(
            (report) =>
              report.songId === songId &&
              report.reporterId === viewer.userId &&
              report.status === 'open',
          ),
      };
      return copy(detail);
    },
    async getVersion(songId, versionId) {
      await ctx.simulate();
      const viewer = viewerOf(ctx.requireUser());
      const entry = findEntry(songId);
      const version = entry?.versions.find((candidate) => candidate.id === versionId);
      // Retirada ou invisível responde como inexistente.
      if (!entry || !version || entry.song.status === 'removed') throw new ApiError('not_found');
      if (!canViewVersion(entry.song, version, viewer)) throw new ApiError('not_found');
      return copy(attributed(version));
    },
    async proposeVersion(songId, input) {
      await ctx.simulate();
      const viewer = viewerOf(ctx.requireUser());
      const entry = findEntry(songId);
      if (!entry || !canViewSong(entry.song, viewer)) throw new ApiError('not_found');
      if (!isSongAuthor(entry.song, viewer)) throw new ApiError('forbidden');
      if (!canProposeVersion(entry.song, entry.versions, viewer)) {
        throw new ApiError('conflict', 'version-not-allowed');
      }
      if (!input.chordPro.trim() || !input.originalKey.trim()) throw new ApiError('validation');
      const revision = (entry.versions[entry.versions.length - 1]?.revision ?? 0) + 1;
      const version: SongVersion = {
        id: `${songId}-v${revision}`,
        songId,
        revision,
        chordPro: input.chordPro,
        originalKey: input.originalKey,
        createdAt: ctx.now().toISOString(),
        status: 'pending',
      };
      const db = ctx.db();
      db.songs = db.songs.map((e) =>
        e.song.id === songId ? { ...e, versions: [...e.versions, version] } : e,
      );
      return copy(version);
    },
    async report(songId, reason) {
      await ctx.simulate();
      const viewer = viewerOf(ctx.requireUser());
      const entry = findEntry(songId);
      if (!entry || !canViewSong(entry.song, viewer)) throw new ApiError('not_found');
      const db = ctx.db();
      const result = fileReport({
        id: ctx.createId('report'),
        song: entry.song,
        reports: db.reports,
        reporterId: viewer.userId,
        reason,
        createdAt: ctx.now().toISOString(),
      });
      if (!result.ok) {
        throw new ApiError(
          result.error === 'missing-reason' ? 'validation' : 'conflict',
          result.error,
        );
      }
      db.reports.push(result.value);
    },
    async submit(input) {
      await ctx.simulate();
      const user = ctx.requireUser();
      if (!input.title.trim() || !input.chordPro.trim()) throw new ApiError('validation');
      const links = checkSongLinks(input.links);
      if (!links.ok) throw new ApiError('validation', links.error);
      const id = ctx.createId('song');
      const song: CatalogSong = {
        id,
        title: input.title.trim(),
        artist: input.artist.trim(),
        status: 'pending',
        submittedBy: user.id,
        tags: {
          moments: [...input.moments],
          seasons: [...(input.seasons ?? [])],
          themes: SONG_THEMES.filter((theme) => input.themes?.includes(theme)),
          celebrations: [],
        },
        links: links.value,
      };
      const version: SongVersion = {
        id: `${id}-v1`,
        songId: id,
        revision: 1,
        chordPro: input.chordPro,
        originalKey: input.originalKey,
        createdAt: ctx.now().toISOString(),
        status: 'pending',
      };
      ctx.db().songs.push({ song, versions: [version] });
      return copy(song);
    },
  };
}
