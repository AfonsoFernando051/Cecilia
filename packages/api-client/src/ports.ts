import type {
  AccountEntitlements,
  ArtistSummary,
  AuditAction,
  Capability,
  CatalogSong,
  EventRecurrence,
  EventType,
  Invitation,
  LiturgicalDay,
  LiturgicalMoment,
  LiturgicalSeason,
  Member,
  MediaProvider,
  MembershipChange,
  Ministry,
  MinistryEvent,
  NotificationPreferences,
  Arrangement,
  Playlist,
  PlaylistSummary,
  PlatformRole,
  SignupNoticePreferences,
  RecurrenceEnd,
  RecurrencePattern,
  RecurrenceRule,
  ReviewDecision,
  Role,
  SetlistDraft,
  SetlistRevision,
  SheetKind,
  RosterEntry,
  RosterFunction,
  RosterFunctions,
  SongLinks,
  SongNote,
  SongTagging,
  SongGenre,
  SongTheme,
  SongReport,
  SongVersion,
  SuggestionReason,
  TeamNote,
  User,
  MelodyRange,
  VersionChoice,
  MomentTemplate,
  MomentTemplateContent,
  MomentTemplateType,
  PublicMomentTemplate,
  TemplateAuditAction,
  MomentsType,
} from '@missa/domain';

/**
 * Contratos de dados usados pelos apps. Hoje implementados por um mock em memória;
 * em E2 por um cliente HTTP gerado a partir do OpenAPI, sem mudar as telas.
 */
export interface Page<T> {
  readonly items: readonly T[];
  readonly page: number;
  readonly pageSize: number;
  readonly total: number;
}

export interface AccountDeletion {
  /** Até quando entrar de novo desfaz o pedido. */
  readonly purgeAfter: string;
}

/** Com o que a conta entra (ADR-029). */
export interface SignInMethods {
  readonly password: boolean;
  /** Há uma conta Google vinculada. */
  readonly google: boolean;
}

export interface SessionApi {
  signIn(input: { email: string; password: string }): Promise<User>;
  signUp(input: { displayName: string; email: string; password: string }): Promise<User>;
  /**
   * Troca o token de identidade do Google por uma sessão de Cecília; cria a conta no
   * primeiro acesso (ADR-012, ADR-029). Quem a oferece é a plataforma, que obtém o token.
   */
  signInWithGoogle(idToken: string): Promise<User>;
  /** Com o que a conta entra, para a pessoa saber o que ainda pode vincular. */
  signInMethods(): Promise<SignInMethods>;
  /**
   * Vincula uma conta Google à conta da sessão. A senha prova que a conta é de quem pede; o
   * token, que a conta Google também (ADR-029).
   */
  linkGoogle(input: { idToken: string; password: string }): Promise<void>;
  /**
   * Dá a primeira senha à conta criada pelo Google, para entrar também com o e-mail dela. O
   * token precisa ser da conta Google vinculada (ADR-038); as sessões continuam.
   */
  createPassword(input: { idToken: string; password: string }): Promise<void>;
  /**
   * Resolve quando o link saiu para o e-mail. Recusa com `not_found` se nenhuma conta o tem e com
   * `email_delivery_failed` se o envio falhou.
   */
  requestPasswordReset(email: string): Promise<void>;
  /** Troca a senha com o token do link recebido por e-mail; encerra todas as sessões. */
  resetPassword(token: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  /**
   * Pede a exclusão da conta (ADR-022). Conta que entra por senha a envia. Aceito o pedido,
   * as sessões acabam.
   */
  requestAccountDeletion(password?: string): Promise<AccountDeletion>;
  /** Avisa que a conta foi excluída: o aparelho apaga o que guardou dela. */
  readonly onAccountDeleted?: ((listener: () => void) => () => void) | undefined;
  me(): Promise<User | null>;
  /** Avisa quando o servidor encerra a sessão em uso. O mock não tem o que avisar. */
  readonly onEnded?: ((listener: () => void) => () => void) | undefined;
}

export interface MinistrySummary {
  readonly ministry: Ministry;
  readonly roleName: string;
  readonly capabilities: readonly Capability[];
  readonly memberCount: number;
}

export interface MinistryDetail {
  readonly ministry: Ministry;
  readonly members: readonly Member[];
  readonly roles: readonly Role[];
  readonly invitations: readonly Invitation[];
  readonly myCapabilities: readonly Capability[];
}

export interface IssuedInvitation extends Invitation {
  /** Segredo mostrado uma única vez; o servidor guarda apenas o hash (BR13). */
  readonly code: string;
}

/** O que um convite válido oferece, para a pessoa decidir antes de entrar (BR49). */
export interface InvitationPreview {
  readonly ministry: Ministry;
  readonly roleName: string;
  /** Quem já participa mantém o papel que tem. */
  readonly alreadyMember: boolean;
}

export interface MinistriesApi {
  listMine(): Promise<MinistrySummary[]>;
  get(ministryId: string): Promise<MinistryDetail>;
  create(input: { name: string }): Promise<Ministry>;
  /** O espaço de quem toca sozinho (ADR-028): cria na primeira vez, depois devolve o mesmo. */
  openPersonalSpace(): Promise<Ministry>;
  applyChange(ministryId: string, change: MembershipChange): Promise<MinistryDetail>;
  /** A própria pessoa sai, sem depender de permissão (BR87). */
  leave(ministryId: string): Promise<void>;
  createInvitation(ministryId: string, roleId: string): Promise<IssuedInvitation>;
  revokeInvitation(ministryId: string, invitationId: string): Promise<Invitation>;
  /** Mostra o convite sem entrar no ministério. */
  previewInvitation(code: string): Promise<InvitationPreview>;
  acceptInvitation(code: string): Promise<Ministry>;
}

/** Quando uma data do evento começa e, no retiro, termina. */
export interface EventDateInput {
  readonly startsAt: string;
  /** Último dia (AAAA-MM-DD); obrigatório no retiro e `null` nos demais (ADR-025). */
  readonly endDate: string | null;
  /** Horário (HH:MM) do término; só o retiro aceita. */
  readonly endTime: string | null;
}

export interface CreateEventInput extends EventDateInput {
  readonly ministryId: string;
  readonly type: EventType;
  readonly title: string;
  readonly timezone: string;
  readonly location: string;
  /** As outras datas do mesmo evento, que dividem o repertório com esta (BR39). */
  readonly otherDates?: readonly EventDateInput[];
}

/** Campos que podem mudar depois da criação; o tipo define a estrutura do repertório. */
export type UpdateEventInput = Pick<
  CreateEventInput,
  'title' | 'startsAt' | 'endDate' | 'endTime' | 'timezone' | 'location'
>;

/** Local já usado pelo ministério, para preencher o campo "Local" (ADR-011). */
export interface LocationSuggestion {
  readonly id: string;
  readonly name: string;
}

export interface EventsApi {
  /** Leva todas as datas do evento, com o repertório. */
  transfer(eventId: string, ministryId: string, expectedVersion: number): Promise<MinistryEvent>;
  /** Locais em uso no ministério, sem diferenciar caixa e acentos. */
  suggestLocations(ministryId: string, search: string): Promise<LocationSuggestion[]>;
  list(ministryId: string): Promise<MinistryEvent[]>;
  get(eventId: string): Promise<MinistryEvent>;
  /** Cria o evento em todas as datas, ou em nenhuma; devolve a primeira. */
  create(input: CreateEventInput): Promise<MinistryEvent>;
  /** O mesmo evento em mais uma data, com o mesmo repertório (BR39); devolve a data nova. */
  addDate(eventId: string, date: EventDateInput): Promise<MinistryEvent>;
  /** O título muda em todas as datas do evento; o resto, só nesta. */
  update(eventId: string, input: UpdateEventInput, expectedVersion: number): Promise<MinistryEvent>;
  /**
   * Transforma o ensaio com momentos no evento que ele prepara; o servidor decide o tipo (BR77).
   * O repertório, a publicação, a escala e os links continuam.
   */
  convertRehearsal(
    eventId: string,
    input: UpdateEventInput,
    expectedVersion: number,
  ): Promise<MinistryEvent>;
  /** Cancela só esta data. */
  cancel(eventId: string): Promise<MinistryEvent>;
  /** Encerra o evento de um dia que já começou; repetir não muda nada. */
  finish(eventId: string): Promise<MinistryEvent>;
}

export interface SongSearchInput {
  readonly query: string;
  /** Só as músicas desse artista, como o devolve `SongsApi.artists`; a página do artista o usa. */
  readonly artistId?: string;
  readonly moment?: LiturgicalMoment;
  readonly season?: LiturgicalSeason;
  readonly theme?: SongTheme;
  /** Só as músicas de Resenha/Fraternidade têm gênero (BR83). */
  readonly genre?: SongGenre;
  readonly page: number;
  readonly pageSize: number;
}

/** O que da versão publicada ajuda a escolher entre cifras de mesmo nome. */
export interface PublishedVersionSummary {
  readonly originalKey: string;
  readonly revision: number;
}

export interface SongListing extends CatalogSong {
  /** Ausente nas respostas de um servidor anterior a este campo. */
  readonly current?: PublishedVersionSummary;
}

/** Outra música da Biblioteca do mesmo grupo: a principal ou uma versão dela (BR58). */
export interface OtherVersion {
  readonly songId: string;
  readonly title: string;
  readonly artist: string;
  readonly principal: boolean;
  /** `complete` na principal. */
  readonly kind: SheetKind;
  readonly originalKey: string;
}

export interface SongDetail {
  readonly song: CatalogSong;
  readonly versions: readonly SongVersion[];
  /** Versão em uso; uma proposta pendente nunca ocupa este lugar. */
  readonly latest: SongVersion;
  /** Proposta aguardando moderação, visível só ao autor e a moderadores. */
  readonly proposed: SongVersion | null;
  readonly canPropose: boolean;
  /** Última recusa ainda não superada, visível ao autor e a moderadores. */
  readonly rejected: SongVersion | null;
  readonly reportedByMe: boolean;
  /** A principal primeiro, depois por artista; vazio quando a música não tem outras (BR58). */
  readonly otherVersions: readonly OtherVersion[];
}

export interface VersionProposal {
  readonly artists?: readonly string[];
  readonly chordPro: string;
  readonly originalKey: string;
  /** As notas extremas da melodia, no tom original (BR54). */
  readonly melody?: MelodyRange;
  /** Só valem na música quando a moderação aprova a versão; um serviço vazio não a altera (BR19). */
  readonly links?: Partial<SongLinks>;
  /**
   * Momentos, tempos e categorias que a versão propõe; só valem na música quando a moderação a
   * aprova (BR21). Ausente, ou igual ao da música, não muda as marcações.
   */
  readonly tags?: SongTagging;
}

export interface SongSubmission {
  readonly title: string;
  /** De 1 a 5 artistas, na ordem do crédito; os já cadastrados são reaproveitados pelo nome. */
  readonly artists: readonly string[];
  readonly chordPro: string;
  readonly originalKey: string;
  /** As notas extremas da melodia, no tom original (BR54). */
  readonly melody?: MelodyRange;
  readonly moments: readonly LiturgicalMoment[];
  /** Vazio ou ausente significa adequada a qualquer tempo. */
  readonly seasons?: readonly LiturgicalSeason[];
  /** Categorias para além da missa; vazio ou ausente significa nenhuma. */
  readonly themes?: readonly SongTheme[];
  /** Só em Resenha/Fraternidade (BR83); vazio ou ausente significa nenhum. */
  readonly genres?: readonly SongGenre[];
  /** Onde ouvir; conferido pela moderação junto com a cifra (BR19). */
  readonly links?: SongLinks;
  /** De qual música publicada esta é versão; ausente quando é a principal (BR58). */
  readonly versionOf?: VersionChoice;
}

export interface ArtistSearchInput {
  readonly query: string;
  readonly page: number;
  readonly pageSize: number;
}

/** O que qualquer pessoa vê de uma música, sem conta (RF05): nunca a cifra nem quem a enviou. */
export interface PublicSong {
  readonly title: string;
  readonly artist: string;
  readonly originalKey: string;
}

/** Uma lista pública é de um momento da missa ou de um tempo litúrgico. */
export type PublicSongFilter =
  { readonly moment: LiturgicalMoment } | { readonly season: LiturgicalSeason };

/** Os momentos e os tempos que têm música publicada, na ordem do domínio. */
export interface PublicSongLists {
  readonly moments: readonly LiturgicalMoment[];
  readonly seasons: readonly LiturgicalSeason[];
}

/** À parte do `ApiClient`: não tem sessão, e só as páginas abertas da web a usam (ADR-053). */
export interface PublicSongsApi {
  lists(): Promise<PublicSongLists>;
  songs(filter: PublicSongFilter, page: number): Promise<Page<PublicSong>>;
}

export interface SongsApi {
  search(input: SongSearchInput): Promise<Page<SongListing>>;
  /** Artistas com música publicada, achados pelo nome e em ordem de nome (RF06). */
  artists(input: ArtistSearchInput): Promise<Page<ArtistSummary>>;
  /** Um artista com música publicada; sem ela, `not_found`. */
  artist(artistId: string): Promise<ArtistSummary>;
  get(songId: string): Promise<SongDetail>;
  getVersion(songId: string, versionId: string): Promise<SongVersion>;
  submit(input: SongSubmission): Promise<CatalogSong>;
  proposeVersion(songId: string, input: VersionProposal): Promise<SongVersion>;
  report(songId: string, reason: string): Promise<void>;
}

/** O que um canal do YouTube escreveu sobre um vídeo, em texto simples. */
export interface VideoText {
  readonly title: string;
  readonly channelTitle: string;
  readonly description: string;
}

export interface SongImportRequest {
  readonly song: SongSubmission;
  /** Publica já; sem isso, a música espera a moderação. */
  readonly publish: boolean;
}

export interface SongImportResult {
  readonly songId: string;
  readonly status: 'published' | 'pending';
}

/** Importação de músicas em lote, só para quem modera ou administra a plataforma (BR89). */
export interface SongImportsApi {
  /**
   * Envia uma música e, se pedido, a publica: tudo ou nada. Recusa com `conflict` a que já existe
   * (`song-already-published`) ou já espera a moderação (`song-already-queued`).
   */
  import(request: SongImportRequest): Promise<SongImportResult>;
  /**
   * O texto de um vídeo do YouTube, para tirar dele a cifra. Recusa com `video-import-unavailable`
   * quando o servidor não tem chave, e com `video-not-found` quando o vídeo é privado ou não existe.
   */
  videoText(url: string): Promise<VideoText>;
}

export interface ModerationSubmission {
  readonly kind: 'new-song' | 'new-version';
  readonly song: CatalogSong;
  readonly version: SongVersion;
  readonly authorName: string;
}

export interface ModerationReport {
  readonly report: SongReport;
  readonly song: CatalogSong;
  readonly reporterName: string;
}

export interface AuditEntry {
  readonly id: string;
  readonly at: string;
  readonly actorName: string;
  readonly action: AuditAction;
  readonly songId: string;
  readonly songTitle: string;
  readonly versionId?: string;
  /** Anotação da decisão ou o motivo; restrita a moderadores. */
  readonly note: string;
}

export interface ModerationQueue {
  readonly submissions: readonly ModerationSubmission[];
  readonly reports: readonly ModerationReport[];
  /** Mais recente primeiro. */
  readonly history: readonly AuditEntry[];
}

export interface ModerationCase {
  readonly song: CatalogSong;
  readonly authorName: string | null;
  /** Quem consulta enviou a cifra e, por isso, não a aprova (BR22). */
  readonly ownSubmission: boolean;
  readonly published: SongVersion | null;
  readonly pending: SongVersion | null;
  readonly reports: readonly ModerationReport[];
}

/** Exclusivo de moderadores globais (BR02); o servidor recusa os demais. */
/** Um envio em análise, com a cópia pública que ele substituiria. */
export interface TemplateSubmission {
  /** O id é o do envio. */
  readonly template: PublicMomentTemplate;
  readonly submittedAt: string;
  readonly authorName: string;
  readonly ownSubmission: boolean;
  readonly published: MomentTemplateContent | null;
}

export interface SharedTemplate {
  readonly template: PublicMomentTemplate;
  /** `null`: a conta do autor foi excluída. */
  readonly authorName: string | null;
}

export interface TemplateAuditEntry {
  readonly id: string;
  readonly at: string;
  readonly actorName: string;
  readonly action: TemplateAuditAction;
  /** `null`: o autor excluiu o template. */
  readonly templateName: string | null;
  readonly note: string;
}

/** O que a moderação vê dos templates de momentos (BR78), à parte da fila das músicas. */
export interface TemplateModeration {
  readonly submissions: readonly TemplateSubmission[];
  readonly published: readonly SharedTemplate[];
  readonly history: readonly TemplateAuditEntry[];
}

export interface ModerationApi {
  templates(): Promise<TemplateModeration>;
  /** A recusa exige motivo, que o autor lê. */
  reviewTemplate(submissionId: string, decision: ReviewDecision): Promise<void>;
  /** Tira da lista de todos. Os eventos que o usaram não mudam. */
  takeDownTemplate(submissionId: string, reason: string): Promise<void>;
  queue(): Promise<ModerationQueue>;
  get(songId: string): Promise<ModerationCase>;
  review(songId: string, versionId: string, decision: ReviewDecision): Promise<void>;
  takeDown(songId: string, reason: string): Promise<void>;
  dismissReports(songId: string, reason: string): Promise<void>;
  /** Troca os links da música; a mudança vale na hora e fica registrada. */
  setSongLinks(songId: string, links: SongLinks): Promise<void>;
  /** Troca os momentos, tempos e categorias; também vale na hora e fica registrada. */
  setSongTags(songId: string, tagging: SongTagging): Promise<void>;
  /** Associa a música a outra, ou a torna principal com `null`; vale na hora (BR58). */
  setVersionOf(songId: string, choice: VersionChoice | null): Promise<void>;
}

export interface SongSuggestion {
  readonly song: CatalogSong;
  readonly reasons: readonly SuggestionReason[];
}

export interface LiturgyApi {
  day(date: string): Promise<LiturgicalDay | null>;
  month(year: number, month: number): Promise<LiturgicalDay[]>;
  suggestions(input: { date: string; moment: LiturgicalMoment }): Promise<SongSuggestion[]>;
}

export interface SetlistState {
  readonly eventId: string;
  readonly draft: SetlistDraft;
  /** Versão do rascunho para concorrência otimista (If-Match). */
  readonly draftVersion: number;
  readonly published: SetlistRevision | null;
  readonly canEdit: boolean;
  readonly canPublish: boolean;
}

/** PDF para imprimir, PowerPoint para projetar (ADR-045). */
export type SetlistExportFile = 'pdf' | 'pptx';
/** Com cifra ou só a letra. */
export type SetlistExportContent = 'chords' | 'lyrics';
export type SetlistExportSource = 'draft' | 'published';

export interface SetlistsApi {
  /** Disponível quando a fonte de dados oferece exportação. */
  exportFile?(
    eventId: string,
    file: SetlistExportFile,
    source: SetlistExportSource,
    content?: SetlistExportContent,
  ): Promise<ArrayBuffer>;
  get(eventId: string): Promise<SetlistState>;
  saveDraft(eventId: string, draft: SetlistDraft, expectedVersion: number): Promise<SetlistState>;
  publish(eventId: string, idempotencyKey: string): Promise<SetlistState>;
}

export interface OfflineManifestDto {
  /** Ausente nas respostas de servidores anteriores às playlists: é de evento (ADR-037). */
  readonly kind?: 'event' | 'playlist';
  /** Na playlist, o id dela. */
  readonly eventId: string;
  readonly eventTitle: string;
  readonly revision: number;
  /** Até quando a cópia no aparelho pode ser aberta (ISO 8601, UTC); depois, só revalidando. */
  readonly validUntil: string;
  /** O que a pessoa faz na escala deste evento (BR71); ausente quando nada. */
  readonly ownFunctions?: readonly RosterFunction[];
  readonly items: readonly {
    readonly itemKey: string;
    /** Ausente nas respostas de servidores anteriores às anotações. */
    readonly songId?: string;
    readonly songVersionId: string;
    readonly hash: string;
    readonly songTitle: string;
    readonly originalKey: string;
    /** Ausente quando ninguém informou as notas da melodia (BR54). */
    readonly melody?: MelodyRange;
    readonly eventKey: string;
    readonly capo?: number;
    readonly moment: LiturgicalMoment | null;
    /** Nome livre do momento do retiro (ADR-025). */
    readonly momentName: string | null;
    /** Onde ouvir a música, como estava quando o pacote foi montado (BR19). */
    readonly links: SongLinks;
    /** Orientações da equipe (BR71). */
    readonly notes?: readonly TeamNote[];
    /** O lembrete particular da pessoa (BR72). */
    readonly personalNote?: string;
  }[];
}

export interface OfflinePackageDto {
  readonly manifest: OfflineManifestDto;
  readonly payloads: Readonly<Record<string, string>>;
}

export interface OfflineApi {
  manifest(eventId: string): Promise<OfflinePackageDto>;
}

export interface SavePlaylistInput {
  readonly name: string;
  /** As músicas na ordem; sem repetir (BR33). */
  readonly songIds: readonly string[];
  /** A revisão que a pessoa viu; se mudou, a gravação é recusada com `conflict`. */
  readonly revision: number;
}

/** Playlists pessoais (BR33, ADR-037): só a dona as lê ou muda; as demais contas recebem `not_found`. */
export interface CreateMomentTemplateInput extends MomentTemplateContent {
  readonly type: MomentTemplateType;
}

export interface SaveMomentTemplateInput extends MomentTemplateContent {
  /** A revisão que a tela mostra. */
  readonly revision: number;
}

/** Templates de momentos da conta (BR73, ADR-059). */
export interface MomentTemplatesApi {
  /** Os da conta, do mais recente para o mais antigo. */
  list(): Promise<MomentTemplate[]>;
  /** Recusa com `validation` acima de 50 templates. */
  create(input: CreateMomentTemplateInput): Promise<MomentTemplate>;
  /** `conflict` se a revisão não é a atual. */
  save(templateId: string, input: SaveMomentTemplateInput): Promise<MomentTemplate>;
  remove(templateId: string): Promise<void>;
  /** Os aprovados, para todos, em ordem de nome (BR78). */
  listPublic(): Promise<PublicMomentTemplate[]>;
  /**
   * Envia uma cópia do template à moderação. `conflict` se já há uma em análise; `validation`
   * acima de 5 na conta ou se a cópia pública já é igual.
   */
  submit(templateId: string): Promise<void>;
  cancelSubmission(templateId: string): Promise<void>;
  /** Tira do ar a cópia pública e cancela a atualização em análise. */
  stopSharing(templateId: string): Promise<void>;
}

export interface PlaylistsApi {
  /** As da conta, da mais recente para a mais antiga. */
  list(): Promise<PlaylistSummary[]>;
  get(playlistId: string): Promise<Playlist>;
  /** Cria vazia; recusa com `validation` acima de 50 playlists (BR33). */
  create(input: { name: string }): Promise<Playlist>;
  /** Troca nome e músicas de uma vez; `conflict` se a revisão não é a atual. */
  save(playlistId: string, input: SavePlaylistInput): Promise<Playlist>;
  /** Adiciona sem repetir. Se a música já existe, atualiza apenas o ajuste enviado. */
  addSong(
    playlistId: string,
    songId: string,
    arrangement?: Arrangement,
    revision?: number,
  ): Promise<Playlist>;
  remove(playlistId: string): Promise<void>;
  /** O pacote para uso sem rede, como o do repertório de um evento (BR36). */
  offlinePackage(playlistId: string): Promise<OfflinePackageDto>;
}

export interface PlansApi {
  /**
   * O plano da conta e o que ele libera, como o servidor decide (RF24, ADR-046). A falha desta
   * consulta não tira acesso a nada (BR48).
   */
  mine(): Promise<AccountEntitlements>;
}

export interface UserSearchInput {
  /** Parte do nome ou do e-mail; vazio lista todas as contas. */
  readonly query: string;
  readonly page: number;
  readonly pageSize: number;
}

/** Um pedido de preenchimento dos links do YouTube e do Spotify (ADR-032, BR25). */
export interface LinkFillRequest {
  readonly id: string;
  readonly requestedAt: string;
  readonly state: 'open' | 'completed';
  /** Links gravados por este pedido. */
  readonly filled: Readonly<Record<MediaProvider, number>>;
  /** Buscas que falharam; cada rodada tenta de novo. */
  readonly failed: number;
  /** Até quando o serviço pediu para esperar (cota do dia ou limite de ritmo). */
  readonly pausedUntil: Readonly<Record<MediaProvider, string | null>>;
  readonly completedAt: string | null;
}

export interface LinkFillRemaining {
  /** Músicas publicadas sem o link do serviço. */
  readonly withoutLink: number;
  /** Entre elas, as que ainda não foram buscadas. */
  readonly unsearched: number;
}

export interface LinkFillStatus {
  /** Quais serviços têm chave configurada no servidor. */
  readonly available: Readonly<Record<MediaProvider, boolean>>;
  /** O último pedido; `null` se nunca houve um. */
  readonly request: LinkFillRequest | null;
  readonly remaining: Readonly<Record<MediaProvider, LinkFillRemaining>>;
}

/** O uso de uma semana, de segunda a domingo, em São Paulo (BR57). Só contagens. */
export interface UsageWeek {
  /** A segunda-feira (AAAA-MM-DD). */
  readonly startsOn: string;
  readonly signUps: number;
  /** Contas que criaram o primeiro evento. */
  readonly firstEvents: number;
  readonly eventsCreated: number;
  readonly setlistsPublished: number;
  /** Ministérios que publicaram algum repertório. */
  readonly activeMinistries: number;
  readonly invitationsCreated: number;
  /** Entradas em ministérios; `null` nas semanas anteriores ao registro da data. */
  readonly ministryEntries: number | null;
}

/** Quanto o Cecília é usado, sem nomes nem conteúdo e sem as contas da equipe (BR57). */
export interface UsageReport {
  readonly accounts: number;
  readonly ministries: number;
  /** Os que publicaram em pelo menos 3 das últimas 4 semanas inteiras. */
  readonly regularMinistries: number;
  /** Da semana atual, ainda em curso, para trás. */
  readonly weeks: readonly UsageWeek[];
}

/** Exclusivo de administradores da plataforma (BR24); o servidor recusa os demais. */
export interface AdminApi {
  /** Quem tem algum papel vem primeiro; dentro de cada grupo, em ordem de nome. */
  searchUsers(input: UserSearchInput): Promise<Page<User>>;
  /** Concede ou retira um papel e devolve a conta como ficou. */
  setRole(userId: string, role: PlatformRole, granted: boolean): Promise<User>;
  /** Andamento do preenchimento de links da Biblioteca. */
  linkFillStatus(): Promise<LinkFillStatus>;
  /**
   * Pede o preenchimento e devolve o andamento. Havendo um pedido aberto, devolve o mesmo.
   * Recusa com `conflict` e `link-fill-unavailable` quando o servidor não tem chave de nenhum serviço.
   */
  requestLinkFill(): Promise<LinkFillStatus>;
  /** Quanto o Cecília é usado, em totais por semana. */
  usage(): Promise<UsageReport>;
  /** Por onde esta pessoa sabe das contas novas (BR85); sem escolha, pelos dois meios. */
  signupNotices(): Promise<SignupNoticePreferences>;
  changeSignupNotices(preferences: SignupNoticePreferences): Promise<SignupNoticePreferences>;
}

/** Como está o compartilhamento do repertório de um evento por link (BR40, ADR-041). */
export interface SetlistShareStatus {
  /** Quem pode publicar o repertório gera e desativa os links. */
  readonly canShare: boolean;
  /** Links que ainda abrem o repertório; o endereço de cada um só aparece ao ser gerado. */
  readonly activeLinks: number;
  /** Quando o link mais recente foi gerado (ISO 8601, UTC). */
  readonly sharedSince: string | null;
}

/** Item do repertório recebido: o da revisão publicada, com o necessário para tocar. */
export interface SharedSetlistItem {
  readonly itemKey: string;
  readonly songId: string;
  readonly songVersionId: string;
  readonly hash: string;
  readonly songTitle: string;
  readonly originalKey: string;
  readonly melody?: MelodyRange;
  readonly eventKey: string;
  readonly capo?: number;
  readonly moment: LiturgicalMoment | null;
  readonly momentName: string | null;
  readonly links: SongLinks;
}

/**
 * O repertório que um link abre: a última revisão publicada do evento, com quem o fez e o
 * nome, o tipo e a data do evento, sem local nem pessoas (BR40).
 */
export interface SharedSetlistDto {
  readonly code: string;
  /** O ministério, ou o nome da pessoa quando vem de um espaço pessoal. */
  readonly source: { readonly name: string; readonly personal: boolean };
  readonly event: {
    readonly title: string;
    readonly type: EventType;
    readonly startsAt: string;
    readonly endDate: string | null;
    readonly timezone: string;
  };
  readonly revision: number;
  readonly publishedAt: string;
  /** De um ensaio com momentos, como ele se divide (BR76). */
  readonly momentsType?: MomentsType;
  readonly items: readonly SharedSetlistItem[];
  /** ChordPro por `songVersionId`. */
  readonly payloads: Readonly<Record<string, string>>;
}

/** Compartilhar o repertório publicado de um evento por link (BR40, ADR-041). */
export interface SetlistSharingApi {
  status(eventId: string): Promise<SetlistShareStatus>;
  /** Gera mais um link; os anteriores continuam valendo. Devolve o código, mostrado só agora. */
  create(eventId: string): Promise<{ readonly code: string }>;
  /** Desativa todos os links do evento. */
  stop(eventId: string): Promise<void>;
  /** Qualquer conta abre o link; link desativado ou inexistente responde `not_found`. */
  open(code: string): Promise<SharedSetlistDto>;
}

/** O que o formulário manda ao criar um evento que se repete (BR42, ADR-043). */
export interface CreateRecurrenceInput {
  readonly ministryId: string;
  readonly type: EventType;
  readonly title: string;
  readonly location: string;
  readonly timezone: string;
  /** HH:MM no fuso do local. */
  readonly startTime: string;
  readonly rule: RecurrenceRule;
}

/** "Esta e as seguintes": a regra nova, a partir de `fromDate` (BR43). */
export interface ChangeRecurrenceInput {
  readonly fromDate: string;
  readonly title: string;
  readonly location: string;
  readonly timezone: string;
  readonly startTime: string;
  readonly pattern: RecurrencePattern;
  readonly end: RecurrenceEnd;
}

export interface RecurrenceCreated {
  readonly recurrence: EventRecurrence;
  /** A primeira ocorrência, para o app abri-la. */
  readonly firstOccurrence: MinistryEvent;
}

export interface RecurrenceChanged {
  readonly recurrence: EventRecurrence;
  /** Quantas ocorrências saíram da repetição e ficaram como eventos avulsos. */
  readonly releasedCount: number;
}

export interface RecurrencesApi {
  /** As que ainda valem, para o calendário prever as próximas datas. */
  list(ministryId: string): Promise<EventRecurrence[]>;
  /** Também encerrada: a ocorrência passada ainda mostra de onde veio. */
  get(recurrenceId: string): Promise<EventRecurrence>;
  create(input: CreateRecurrenceInput): Promise<RecurrenceCreated>;
  change(
    recurrenceId: string,
    input: ChangeRecurrenceInput,
    expectedVersion: number,
  ): Promise<RecurrenceChanged>;
  end(recurrenceId: string, fromDate: string, expectedVersion: number): Promise<RecurrenceChanged>;
}

/** As plataformas do app, em que o aparelho dá um token do FCM ou do APNs. */
export type NativePushPlatform = 'android' | 'ios';
/** Onde o aviso chega (ADR-044). */
export type PushPlatform = NativePushPlatform | 'web';

/** O endereço deste aparelho: o token do app, ou a inscrição do navegador e as chaves dela. */
export type DeviceSubscription =
  | { readonly platform: NativePushPlatform; readonly token: string }
  | {
      readonly platform: 'web';
      readonly endpoint: string;
      readonly keys: { readonly p256dh: string; readonly auth: string };
    };

export interface PushConfig {
  /** As plataformas do app com serviço de push configurado no servidor. */
  readonly channels: readonly NativePushPlatform[];
  /** A chave pública VAPID, com que o navegador se inscreve; `null` sem Web Push no servidor. */
  readonly webPushPublicKey: string | null;
}

export interface DeviceReminderStatus {
  /** O aparelho desta sessão recebe os avisos; numa sessão nova, nunca (BR45). */
  readonly active: boolean;
  /** A pessoa o ativou, mas o serviço de push deixou de aceitar o endereço: falta renová-lo. */
  readonly expired: boolean;
}

/** Os avisos por notificação push (BR44, BR45, ADR-044). */
export interface NotificationsApi {
  /** Quando cada aviso sai, para a conta inteira; sem escolha, os padrões. */
  preferences(): Promise<NotificationPreferences>;
  changePreferences(preferences: NotificationPreferences): Promise<NotificationPreferences>;
  pushConfig(): Promise<PushConfig>;
  /**
   * Ativa os avisos no aparelho ou navegador desta sessão. Sem serviço de push para a plataforma,
   * recusa com a mensagem `push-unavailable`.
   */
  subscribeDevice(subscription: DeviceSubscription): Promise<void>;
  /**
   * Dá o endereço novo do aparelho que a pessoa já ativou nesta sessão; `false` se ela o desativou
   * nesse meio-tempo. Nunca ativa.
   */
  renewDevice(subscription: DeviceSubscription): Promise<boolean>;
  /** Desativa os avisos no aparelho desta sessão. */
  unsubscribeDevice(): Promise<void>;
  deviceStatus(): Promise<DeviceReminderStatus>;
}

/** A escala de uma data do evento (BR59). */
export interface Roster {
  readonly entries: readonly RosterEntry[];
  /** Funções que quem monta a escala já criou antes, para sugerir; vazio para os demais. */
  readonly usedFunctions: readonly string[];
}

/** Um evento por vir em que a pessoa está na escala e ainda não respondeu. */
export interface RosterInvitation extends RosterFunctions {
  readonly event: MinistryEvent;
}

export interface RosterReply {
  readonly answer: 'going' | 'not_going';
  /** Só com `not_going`; opcional. */
  readonly reason?: string;
}

/** Quem toca e canta em cada evento, e se cada pessoa vai (BR59, ADR-054). */
export interface RostersApi {
  get(eventId: string): Promise<Roster>;
  /** Põe a pessoa na escala ou troca as funções dela, sem mudar a resposta que já deu. */
  assign(eventId: string, userId: string, functions: RosterFunctions): Promise<Roster>;
  remove(eventId: string, userId: string): Promise<Roster>;
  /** A resposta da própria pessoa, que pode mudar até o evento começar. */
  answer(eventId: string, reply: RosterReply): Promise<Roster>;
  /** Os eventos por vir, de todos os ministérios, que esperam a resposta da pessoa. */
  pending(): Promise<RosterInvitation[]>;
}

/** Quem aceitou tocar num evento sem ser do ministério dele. */
export interface EventGuest {
  readonly userId: string;
  readonly displayName: string;
}

/** Os convidados do evento e quantos links ainda abrem, para quem gerencia eventos (BR62). */
export interface EventGuests {
  readonly activeLinks: number;
  readonly guests: readonly EventGuest[];
}

/** Quem convidou: o ministério ou, no espaço pessoal, a pessoa. */
export interface EventHost {
  readonly name: string;
  readonly personal: boolean;
}

/** O que o convite mostra antes de a pessoa decidir, mesmo sem conta. */
export interface EventInvitationPreview {
  readonly host: EventHost;
  readonly event: Pick<
    MinistryEvent,
    'title' | 'type' | 'startsAt' | 'endDate' | 'endTime' | 'timezone' | 'location'
  >;
}

/** Um evento de que a pessoa participa como convidada. */
export interface GuestEvent {
  readonly event: MinistryEvent;
  readonly host: EventHost;
}

/** Convites por link para tocar num evento, sem entrar no ministério (BR62, ADR-055). */
export interface EventGuestsApi {
  /** Exige gerenciar eventos. */
  of(eventId: string): Promise<EventGuests>;
  /** Mais um link; o código só aparece nesta resposta. */
  createLink(eventId: string): Promise<{ readonly code: string }>;
  /** Desativa todos os links; quem já aceitou continua. */
  stopLinks(eventId: string): Promise<void>;
  /** Quem gerencia eventos tira qualquer convidado; o convidado, só a si mesmo. */
  remove(eventId: string, userId: string): Promise<void>;
  preview(code: string): Promise<EventInvitationPreview>;
  /** Aceita o convite e devolve o evento; repetir não muda nada. */
  accept(code: string): Promise<MinistryEvent>;
  /** Todas as datas dos eventos em que a pessoa é convidada, em ordem de início. */
  mine(): Promise<GuestEvent[]>;
}

/** Lembretes particulares por música (BR72, ADR-058): só a própria conta os lê ou muda. */
export interface SongNotesApi {
  list(): Promise<SongNote[]>;
  /** Grava ou troca; recusa com `validation` o texto vazio. */
  save(songId: string, text: string): Promise<SongNote>;
  remove(songId: string): Promise<void>;
}

/** O manual do usuário em arquivo (BR70), igual para todos, com ou sem conta. */
export interface ManualApi {
  pdf(): Promise<ArrayBuffer>;
}

export interface ApiClient {
  readonly session: SessionApi;
  readonly ministries: MinistriesApi;
  readonly events: EventsApi;
  readonly recurrences: RecurrencesApi;
  readonly songs: SongsApi;
  readonly liturgy: LiturgyApi;
  readonly setlists: SetlistsApi;
  readonly offline: OfflineApi;
  readonly playlists: PlaylistsApi;
  readonly sharing: SetlistSharingApi;
  readonly guests: EventGuestsApi;
  readonly plans: PlansApi;
  readonly moderation: ModerationApi;
  readonly songImports: SongImportsApi;
  readonly admin: AdminApi;
  readonly notifications: NotificationsApi;
  readonly rosters: RostersApi;
  readonly songNotes: SongNotesApi;
  readonly momentTemplates: MomentTemplatesApi;
  /** Só o servidor faz o arquivo: a demonstração não o tem. */
  readonly manual?: ManualApi;
}
