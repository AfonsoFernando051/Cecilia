import type { OtherVersion, PublicSong, PublicSongFilter, SongListing } from '@missa/api-client';
import type {
  ArtistSummary,
  CatalogSong,
  GroupChange,
  GroupMember,
  LiturgicalMoment,
  LiturgicalSeason,
  MediaProvider,
  MelodyRange,
  SongLinks,
  SongReport,
  SongTagging,
  SongTags,
  SongGenre,
  SongTheme,
  SongVersion,
} from '@missa/domain';

export interface NewSong {
  readonly title: string;
  /** O crédito, já com os nomes unidos. */
  readonly artist: string;
  /** Nomes limpos e sem repetição; o repositório acha ou cria cada artista. */
  readonly artists: readonly string[];
  readonly moments: readonly LiturgicalMoment[];
  readonly seasons: readonly LiturgicalSeason[];
  readonly themes: readonly SongTheme[];
  readonly genres: readonly SongGenre[];
  readonly links: SongLinks;
  readonly submittedBy: string;
}

export interface NewVersion {
  readonly artists?: readonly string[];
  readonly songId: string;
  readonly revision: number;
  readonly chordPro: string;
  readonly originalKey: string;
  readonly melody: MelodyRange | null;
  readonly createdBy: string;
  /** Links propostos com a versão (BR19); um serviço vazio não muda o link da música. */
  readonly links?: SongLinks;
  /** Marcações propostas com a versão (BR21); `null` quando ela não muda as da música. */
  readonly tags?: SongTagging | null;
}

export interface PublishedSearch {
  readonly query: string;
  /** Só as músicas desse artista, como a página do artista pede. */
  readonly artistId?: string | undefined;
  readonly moment?: LiturgicalMoment | undefined;
  readonly season?: LiturgicalSeason | undefined;
  readonly theme?: SongTheme | undefined;
  readonly genre?: SongGenre | undefined;
  readonly limit: number;
  readonly offset: number;
}

export interface SongRepository {
  find(songId: string): Promise<CatalogSong | null>;
  /** Trava a música até o fim da transação: propostas, denúncias e decisões entram em fila. */
  lock(songId: string): Promise<CatalogSong | null>;
  findMany(songIds: readonly string[]): Promise<Map<string, CatalogSong>>;
  versionsOf(songId: string): Promise<SongVersion[]>;
  songIdOfVersion(versionId: string): Promise<string | null>;
  /** Em moderação, de músicas que não foram retiradas; primeiro a que espera há mais tempo. */
  pendingVersions(): Promise<SongVersion[]>;
  /** Versão → quem a criou; as do acervo inicial não têm autor e ficam de fora. */
  creatorsOf(versionIds: readonly string[]): Promise<Map<string, string>>;
  /** Até o fim da transação, uma associação por vez; antes de travar qualquer música. */
  lockGroups(): Promise<void>;
  /** Todas as músicas dos grupos a que estas pertencem (BR58). */
  groupMembers(songIds: readonly string[]): Promise<GroupMember[]>;
  saveGroupChanges(changes: readonly GroupChange[]): Promise<void>;
  /** As outras publicadas do grupo da música, a principal primeiro (BR04, BR58). */
  otherVersions(songId: string): Promise<OtherVersion[]>;
  insertSong(song: NewSong): Promise<CatalogSong>;
  insertVersion(version: NewVersion): Promise<SongVersion>;
  /** Só músicas publicadas (BR04); o texto digitado é literal, sem curingas. */
  searchPublished(search: PublishedSearch): Promise<{ items: SongListing[]; total: number }>;
  publishedForMoment(moment: LiturgicalMoment): Promise<CatalogSong[]>;
  /** Cada artista com ao menos uma música publicada, e quantas tem (BR04). */
  publishedArtists(): Promise<ArtistSummary[]>;
  /** O artista, se tem música publicada; senão `null`, como se não existisse (BR04). */
  publishedArtist(artistId: string): Promise<ArtistSummary | null>;
  saveSongStatus(song: CatalogSong): Promise<void>;
  /** Momentos, tempos e categorias também são da música: a moderação os corrige (BR21). */
  saveSongArtists(song: CatalogSong, names: readonly string[]): Promise<void>;
  saveSongTags(songId: string, tags: SongTags): Promise<void>;
  /** Os links são da música, não de uma versão: podem mudar depois da publicação (BR19). */
  saveSongLinks(songId: string, links: SongLinks): Promise<void>;
  /** Só a situação muda; o conteúdo de uma versão é imutável (BR06). */
  saveVersionStatus(version: SongVersion): Promise<void>;
}

export interface PublicListSearch {
  readonly filter: PublicSongFilter;
  readonly limit: number;
  readonly offset: number;
}

/** O que sai sem conta (RF05): só músicas publicadas, e só título, artista e tom. */
export interface PublicSongRepository {
  /** Os momentos e os tempos com música publicada, sem repetição e em qualquer ordem. */
  publicTags(): Promise<{ moments: readonly string[]; seasons: readonly string[] }>;
  /** Em ordem de título; mesmo título e artista aparecem uma vez, com o tom da principal. */
  publicList(search: PublicListSearch): Promise<{ items: PublicSong[]; total: number }>;
}

/** As músicas publicadas a que falta o link de um serviço (ADR-032). */
export interface LinkGapRepository {
  /** Em ordem de ID, depois de `afterId`. */
  missingLink(
    provider: MediaProvider,
    afterId: string | null,
    limit: number,
  ): Promise<{ id: string; title: string; artist: string }[]>;
  missingLinkIds(provider: MediaProvider): Promise<string[]>;
}

export interface ReportRepository {
  /** Denúncias abertas, de uma música ou de todo o catálogo. */
  open(songId?: string): Promise<SongReport[]>;
  close(songId: string, status: 'dismissed' | 'upheld'): Promise<void>;
  insert(report: SongReport): Promise<void>;
}

export interface StoredReference {
  readonly versionId: string;
  readonly songId: string;
  /** Versão e música publicadas. */
  readonly publishable: boolean;
}

export interface StoredContent {
  readonly versionId: string;
  readonly songTitle: string;
  readonly links: SongLinks;
  readonly originalKey: string;
  readonly melody: MelodyRange | null;
  readonly chordPro: string;
}

/** A versão publicada mais recente de uma música publicada. */
export interface StoredCurrentVersion {
  readonly songId: string;
  readonly versionId: string;
  readonly title: string;
  readonly artist: string;
  readonly originalKey: string;
}

export interface VersionReferenceRepository {
  references(versionIds: readonly string[]): Promise<StoredReference[]>;
  /** Só de músicas publicadas; as retiradas e as desconhecidas ficam de fora (BR12). */
  currentVersions(songIds: readonly string[]): Promise<StoredCurrentVersion[]>;
  /** Conteúdo que ainda pode ser entregue: o de músicas retiradas fica de fora (BR12). */
  publishedContents(versionIds: readonly string[]): Promise<StoredContent[]>;
}
