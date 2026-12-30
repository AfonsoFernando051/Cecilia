import type { Page, SongDetail, SongListing } from '@missa/api-client';
import {
  artistCredit,
  proposedArtistNames,
  canProposeVersion,
  mayProposeVersion,
  canViewSong,
  canViewVersion,
  checkMelody,
  checkSongLinks,
  cleanArtistNames,
  fileReport,
  findArtists,
  isSongAuthor,
  MAX_SONG_ARTISTS,
  normalizeSongTags,
  proposedSongTags,
  SONG_GENRES,
  SONG_THEMES,
  splitVersions,
} from '@missa/domain';
import type {
  ArtistSummary,
  CatalogSong,
  LiturgicalMoment,
  LiturgicalSeason,
  MelodyRange,
  SongLinks,
  SongTagging,
  SongGenre,
  SongTheme,
  SongVersion,
  VersionChoice,
  Viewer,
} from '@missa/domain';
import type { Clock } from '../../kernel/application/clock';
import { ApplicationError } from '../../kernel/application/errors';
import type { Ids, Transactions } from '../../kernel/application/ports';
import type { ReportRepository, SongRepository } from './ports';
import { setVersionOf } from './song-groups';

const MAX_PAGE_SIZE = 100;
/** O que a coluna `songs.artist` comporta. */
const MAX_CREDIT_LENGTH = 200;

export interface SearchInput {
  readonly query: string;
  readonly artistId?: string | undefined;
  readonly moment?: LiturgicalMoment | undefined;
  readonly season?: LiturgicalSeason | undefined;
  readonly theme?: SongTheme | undefined;
  readonly genre?: SongGenre | undefined;
  readonly page: number;
  readonly pageSize: number;
}

export interface ArtistSearchInput {
  readonly query: string;
  readonly page: number;
  readonly pageSize: number;
}

export interface SheetInput {
  readonly chordPro: string;
  readonly originalKey: string;
  /** As notas extremas da melodia, no tom original (BR54). */
  readonly melody?: MelodyRange | undefined;
}

/**
 * Nova versão de uma música: pode trazer links (BR19) e marcações (BR21), que só valem quando
 * a moderação aprova.
 */
export interface ProposalInput extends SheetInput {
  readonly links?: Partial<SongLinks> | undefined;
  readonly artists?: readonly string[] | undefined;
  readonly tags?: SongTagging | undefined;
}

export interface SubmissionInput extends SheetInput {
  readonly title: string;
  /** Os artistas, na ordem do crédito; de 1 a `MAX_SONG_ARTISTS`. */
  readonly artists: readonly string[];
  readonly moments: readonly LiturgicalMoment[];
  readonly seasons?: readonly LiturgicalSeason[] | undefined;
  readonly themes?: readonly SongTheme[] | undefined;
  readonly genres?: readonly SongGenre[] | undefined;
  readonly links?: Partial<SongLinks> | undefined;
  /** De qual música publicada esta é versão; ausente quando é a principal (BR58). */
  readonly versionOf?: VersionChoice | undefined;
}

/** Quem enviou aparece só para a própria pessoa e para moderadores. */
function visibleTo(song: CatalogSong, viewer: Viewer): CatalogSong {
  if (viewer.isModerator || isSongAuthor(song, viewer)) return song;
  const { id, title, artist, artists, status, tags, links, versionOf } = song;
  return {
    id,
    title,
    artist,
    artists,
    status,
    tags,
    links,
    ...(versionOf ? { versionOf } : {}),
  };
}

/** Conteúdo invisível responde como inexistente, sem revelar que existe (BR04). */
function requireVisible(song: CatalogSong | null, viewer: Viewer): CatalogSong {
  if (!song || !canViewSong(song, viewer)) throw new ApplicationError('not-found');
  return song;
}

export interface SongsDependencies {
  readonly songs: SongRepository;
  readonly reports: ReportRepository;
  readonly transactions: Transactions;
  readonly clock: Clock;
  readonly ids: Ids;
}

export class Songs {
  constructor(private readonly deps: SongsDependencies) {}

  async search(viewer: Viewer, input: SearchInput): Promise<Page<SongListing>> {
    const page = Math.max(1, input.page);
    const pageSize = Math.min(Math.max(1, input.pageSize), MAX_PAGE_SIZE);
    const found = await this.deps.songs.searchPublished({
      query: input.query,
      artistId: input.artistId,
      moment: input.moment,
      season: input.season,
      theme: input.theme,
      genre: input.genre,
      limit: pageSize,
      offset: (page - 1) * pageSize,
    });
    return {
      items: found.items.map(({ current, ...song }) => ({
        ...visibleTo(song, viewer),
        ...(current ? { current } : {}),
      })),
      total: found.total,
      page,
      pageSize,
    };
  }

  /** Os artistas com música publicada, achados pelo nome e em ordem de nome (RF06). */
  async artists(input: ArtistSearchInput): Promise<Page<ArtistSummary>> {
    const page = Math.max(1, input.page);
    const pageSize = Math.min(Math.max(1, input.pageSize), MAX_PAGE_SIZE);
    const found = findArtists(await this.deps.songs.publishedArtists(), input.query);
    return {
      items: found.slice((page - 1) * pageSize, page * pageSize),
      total: found.length,
      page,
      pageSize,
    };
  }

  /** Um artista com música publicada; sem ela, responde como inexistente (BR04). */
  async artist(artistId: string): Promise<ArtistSummary> {
    const artist = await this.deps.songs.publishedArtist(artistId);
    if (!artist) throw new ApplicationError('not-found');
    return artist;
  }

  async detail(viewer: Viewer, songId: string): Promise<SongDetail> {
    const { song, versions } = await this.visibleEntry(viewer, songId);
    const { current, proposed, rejected } = splitVersions(song, versions, viewer);
    const latest = current.at(-1);
    if (!latest) throw new ApplicationError('not-found');
    const reports = await this.deps.reports.open(songId);
    return {
      song: visibleTo(song, viewer),
      versions: current,
      latest,
      proposed,
      rejected,
      canPropose: canProposeVersion(song, versions, viewer),
      reportedByMe: reports.some((report) => report.reporterId === viewer.userId),
      otherVersions: song.status === 'published' ? await this.deps.songs.otherVersions(songId) : [],
    };
  }

  async version(viewer: Viewer, songId: string, versionId: string): Promise<SongVersion> {
    const { song, versions } = await this.visibleEntry(viewer, songId);
    const version = versions.find((candidate) => candidate.id === versionId);
    // Conteúdo retirado não é entregue nem a quem modera (BR12).
    if (!version || song.status === 'removed' || !canViewVersion(song, version, viewer)) {
      throw new ApplicationError('not-found');
    }
    return version;
  }

  /** Música nova e sua primeira versão, juntas e em moderação (RF08). */
  submit(viewer: Viewer, input: SubmissionInput): Promise<CatalogSong> {
    const { songs, transactions } = this.deps;
    const links = checkSongLinks(input.links);
    if (!links.ok) return Promise.reject(new ApplicationError('invalid', links.error));
    const melody = checkMelody(input.melody?.lowest, input.melody?.highest);
    if (!melody.ok) return Promise.reject(new ApplicationError('invalid', 'invalid-melody'));
    const artists = cleanArtistNames(input.artists);
    const credit = artistCredit(artists);
    if (
      artists.length < 1 ||
      artists.length > MAX_SONG_ARTISTS ||
      credit.length > MAX_CREDIT_LENGTH
    ) {
      return Promise.reject(new ApplicationError('invalid', 'invalid-artists'));
    }
    // Quem decide o que vale é o servidor: fora da missa não há momento nem tempo (BR23), e o
    // gênero é só de Resenha/Fraternidade (BR83).
    const tags = normalizeSongTags({
      moments: input.moments,
      seasons: input.seasons ?? [],
      // Uma vez cada, na ordem em que os apps mostram as categorias.
      themes: SONG_THEMES.filter((theme) => input.themes?.includes(theme)),
      genres: SONG_GENRES.filter((genre) => input.genres?.includes(genre)),
    });
    return transactions.run(async () => {
      const song = await songs.insertSong({
        links: links.value,
        title: input.title,
        artist: credit,
        artists,
        ...tags,
        submittedBy: viewer.userId,
      });
      await songs.insertVersion({
        songId: song.id,
        revision: 1,
        chordPro: input.chordPro,
        originalKey: input.originalKey,
        melody: melody.value,
        createdBy: viewer.userId,
      });
      if (!input.versionOf) return song;
      await songs.lockGroups();
      const versionOf = await setVersionOf(songs, song.id, input.versionOf);
      return { ...song, ...(versionOf ? { versionOf } : {}) };
    });
  }

  propose(viewer: Viewer, songId: string, sheet: ProposalInput): Promise<SongVersion> {
    const { songs, transactions } = this.deps;
    const links = checkSongLinks(sheet.links);
    if (!links.ok) return Promise.reject(new ApplicationError('invalid', links.error));
    const melody = checkMelody(sheet.melody?.lowest, sheet.melody?.highest);
    if (!melody.ok) return Promise.reject(new ApplicationError('invalid', 'invalid-melody'));
    return transactions.run(async () => {
      const song = requireVisible(await songs.lock(songId), viewer);
      // Só quem enviou a música ou a moderação (BR06); o papel vem da conta, no servidor.
      if (!mayProposeVersion(song, viewer)) throw new ApplicationError('forbidden');
      const versions = await songs.versionsOf(songId);
      if (!canProposeVersion(song, versions, viewer)) {
        throw new ApplicationError('conflict', 'version-not-allowed');
      }
      const artists = proposedArtistNames(song.artists, sheet.artists);
      if (
        artists &&
        (!artists.length ||
          artists.length > MAX_SONG_ARTISTS ||
          artistCredit(artists).length > MAX_CREDIT_LENGTH)
      )
        throw new ApplicationError('invalid', 'invalid-artists');
      return songs.insertVersion({
        ...(artists ? { artists } : {}),
        songId,
        revision: (versions.at(-1)?.revision ?? 0) + 1,
        chordPro: sheet.chordPro,
        originalKey: sheet.originalKey,
        melody: melody.value,
        createdBy: viewer.userId,
        links: links.value,
        tags: sheet.tags ? proposedSongTags(song, sheet.tags) : null,
      });
    });
  }

  report(viewer: Viewer, songId: string, reason: string): Promise<void> {
    const { songs, reports, transactions, clock, ids } = this.deps;
    return transactions.run(async () => {
      const song = requireVisible(await songs.lock(songId), viewer);
      const result = fileReport({
        id: ids.next(),
        song,
        reports: await reports.open(songId),
        reporterId: viewer.userId,
        reason,
        createdAt: clock.now().toISOString(),
      });
      if (!result.ok) {
        throw result.error === 'missing-reason'
          ? new ApplicationError('invalid', result.error)
          : new ApplicationError('conflict', result.error);
      }
      await reports.insert(result.value);
    });
  }

  private async visibleEntry(viewer: Viewer, songId: string) {
    const song = requireVisible(await this.deps.songs.find(songId), viewer);
    return { song, versions: await this.deps.songs.versionsOf(songId) };
  }
}
