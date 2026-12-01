import type {
  Capability,
  CatalogSong,
  EventType,
  Invitation,
  LiturgicalDay,
  LiturgicalMoment,
  LiturgicalSeason,
  Member,
  MembershipChange,
  Ministry,
  MinistryEvent,
  Plan,
  PlanId,
  Role,
  SetlistDraft,
  SetlistRevision,
  SongVersion,
  SuggestionReason,
  User,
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

export interface SessionApi {
  signIn(input: { email: string; password: string }): Promise<User>;
  signUp(input: { displayName: string; email: string; password: string }): Promise<User>;
  requestPasswordReset(email: string): Promise<void>;
  signOut(): Promise<void>;
  me(): Promise<User | null>;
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

export interface MinistriesApi {
  listMine(): Promise<MinistrySummary[]>;
  get(ministryId: string): Promise<MinistryDetail>;
  create(input: { name: string; community: string }): Promise<Ministry>;
  applyChange(ministryId: string, change: MembershipChange): Promise<MinistryDetail>;
  createInvitation(ministryId: string, roleId: string): Promise<Invitation>;
  revokeInvitation(ministryId: string, invitationId: string): Promise<Invitation>;
  acceptInvitation(invitationId: string): Promise<Ministry>;
}

export interface CreateEventInput {
  readonly ministryId: string;
  readonly type: EventType;
  readonly title: string;
  readonly startsAt: string;
  readonly timezone: string;
  readonly location: string;
}

/** Campos que podem mudar depois da criação; o tipo define a estrutura do repertório. */
export type UpdateEventInput = Pick<
  CreateEventInput,
  'title' | 'startsAt' | 'timezone' | 'location'
>;

export interface EventsApi {
  list(ministryId: string): Promise<MinistryEvent[]>;
  get(eventId: string): Promise<MinistryEvent>;
  create(input: CreateEventInput): Promise<MinistryEvent>;
  update(eventId: string, input: UpdateEventInput, expectedVersion: number): Promise<MinistryEvent>;
  cancel(eventId: string): Promise<MinistryEvent>;
}

export interface SongSearchInput {
  readonly query: string;
  readonly moment?: LiturgicalMoment;
  readonly season?: LiturgicalSeason;
  readonly page: number;
  readonly pageSize: number;
}

export interface SongDetail {
  readonly song: CatalogSong;
  readonly versions: readonly SongVersion[];
  /** Versão em uso; uma proposta pendente nunca ocupa este lugar. */
  readonly latest: SongVersion;
  /** Proposta aguardando moderação, visível só ao autor e a moderadores. */
  readonly proposed: SongVersion | null;
  readonly canPropose: boolean;
}

export interface VersionProposal {
  readonly chordPro: string;
  readonly originalKey: string;
}

export interface SongSubmission {
  readonly title: string;
  readonly artist: string;
  readonly chordPro: string;
  readonly originalKey: string;
  readonly moments: readonly LiturgicalMoment[];
}

export interface SongsApi {
  search(input: SongSearchInput): Promise<Page<CatalogSong>>;
  get(songId: string): Promise<SongDetail>;
  getVersion(versionId: string): Promise<SongVersion>;
  submit(input: SongSubmission): Promise<CatalogSong>;
  proposeVersion(songId: string, input: VersionProposal): Promise<SongVersion>;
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

export interface SetlistsApi {
  get(eventId: string): Promise<SetlistState>;
  saveDraft(eventId: string, draft: SetlistDraft, expectedVersion: number): Promise<SetlistState>;
  publish(eventId: string, idempotencyKey: string): Promise<SetlistState>;
}

export interface OfflineManifestDto {
  readonly eventId: string;
  readonly eventTitle: string;
  readonly revision: number;
  readonly items: readonly {
    readonly itemKey: string;
    readonly songVersionId: string;
    readonly hash: string;
    readonly songTitle: string;
    readonly originalKey: string;
    readonly eventKey: string;
    readonly moment: LiturgicalMoment | null;
  }[];
}

export interface OfflineApi {
  manifest(
    eventId: string,
  ): Promise<{ manifest: OfflineManifestDto; payloads: Readonly<Record<string, string>> }>;
}

export interface PlansApi {
  list(): Promise<Plan[]>;
  mine(): Promise<{ planId: PlanId }>;
}

export interface ApiClient {
  readonly session: SessionApi;
  readonly ministries: MinistriesApi;
  readonly events: EventsApi;
  readonly songs: SongsApi;
  readonly liturgy: LiturgyApi;
  readonly setlists: SetlistsApi;
  readonly offline: OfflineApi;
  readonly plans: PlansApi;
}
