import { rosterFixtures, type StoredRosterEntry } from './fixtures/rosters';
import type {
  Arrangement,
  EventRecurrence,
  Invitation,
  LiturgicalDay,
  Member,
  Ministry,
  MinistryEvent,
  NotificationPreferences,
  Role,
  SignupNoticePreferences,
  MomentTemplate,
  PublicMomentTemplate,
  TemplateSubmissionStatus,
  SetlistDraft,
  SetlistRevision,
  SheetKind,
  SongReport,
  User,
} from '@missa/domain';
import type { AuditEntry, TemplateAuditEntry, LinkFillRequest } from '../ports';
import { demoShift } from './demo-dates';
import { MOCK_IDS } from './fixtures/ids';
import { eventFixtures, setlistFixtures } from './fixtures/events';
import { reportFixtures } from './fixtures/reports';
import { liturgyFixtures } from './fixtures/liturgy';
import { membershipFixtures, ministryFixtures, userFixtures } from './fixtures/people';
import { songFixtures, type SongFixture, versionFixtures } from './fixtures/songs';
import { findOrCreateLocation, type StoredLocation } from './locations';

export interface StoredMembership {
  roles: Role[];
  members: Member[];
  invitations: Invitation[];
  /** Conta → quando foi removida do ministério (BR13). */
  leftAt: Map<string, string>;
}

export interface StoredSetlistShare {
  readonly code: string;
  readonly eventId: string;
  /** O ministério que compartilhou: se o evento muda de ministério, o link para. */
  readonly ministryId: string;
  readonly createdAt: string;
}

/** Um convite para tocar num evento (BR62); o servidor real guarda só o hash do código. */
export interface StoredGuestLink {
  readonly code: string;
  readonly eventId: string;
  readonly seriesId: string;
  readonly ministryId: string;
  /** Ordem de criação: o relógio da demonstração pode estar parado. */
  readonly order: number;
}

export interface StoredGuest {
  readonly seriesId: string;
  readonly ministryId: string;
  readonly userId: string;
  /** Quantos links já existiam quando a coordenação tirou a pessoa: nenhum deles a traz de volta. */
  readonly removedAt: number | null;
}

/** Uma playlist como o servidor a guarda: as músicas são só os IDs, na ordem (BR33). */
export interface StoredPlaylist {
  arrangements?: Record<string, Arrangement>;
  id: string;
  ownerId: string;
  name: string;
  revision: number;
  songIds: string[];
  updatedAt: string;
}

/** A ocorrência de uma repetição, como `events.recurrence_*` no servidor (ADR-043). */
export interface StoredOccurrence {
  /** O dia da regra, no fuso dela. */
  readonly date: string;
  /** Editada à parte: deixa de receber as mudanças da regra (BR43). */
  detached: boolean;
}

export interface StoredSetlist {
  draft: SetlistDraft;
  draftVersion: number;
  revisions: SetlistRevision[];
  /** Chave de idempotência → número da revisão publicada. */
  publications: Map<string, number>;
}

/** Uma cópia de template enviada à moderação, com a conta que enviou. */
export interface StoredTemplateSubmission extends PublicMomentTemplate {
  readonly templateId: string;
  readonly ownerId: string;
  readonly status: TemplateSubmissionStatus;
  readonly reason: string | null;
  readonly submittedAt: string;
}

export interface StoredTemplateDecision extends Omit<TemplateAuditEntry, 'templateName'> {
  readonly submissionId: string;
}

/** Estado do "servidor" simulado. Mutável apenas dentro do mock. */
export interface MockDatabase {
  currentUserId: string | null;
  /** Contas que vincularam o Google (ADR-029). */
  googleLinked: Set<string>;
  /** ID da conta → as escolhas dos avisos (BR44); sem entrada, os padrões. */
  notificationPreferences: Map<string, NotificationPreferences>;
  /** ID da conta → por onde ela sabe das contas novas (BR85); sem entrada, os padrões. */
  signupNotices: Map<string, SignupNoticePreferences>;
  users: User[];
  ministries: Ministry[];
  memberships: Map<string, StoredMembership>;
  events: MinistryEvent[];
  recurrences: EventRecurrence[];
  /** ID da ocorrência → o dia dela na regra. */
  occurrences: Map<string, StoredOccurrence>;
  locations: StoredLocation[];
  /** ID do evento → ID do local. */
  eventLocations: Map<string, string>;
  songs: SongFixture[];
  /**
   * ID da versão → quem a criou, quando não é quem enviou a música: a moderação também propõe
   * versões (BR06). Sem registro aqui, vale quem enviou a música.
   */
  versionCreators: Map<string, string>;
  /** Versão → a principal dela, e o que a versão traz (BR58). */
  mainSongIds: Map<string, string>;
  versionKinds: Map<string, SheetKind>;
  liturgy: readonly LiturgicalDay[];
  /** ID da primeira data do evento → repertório, o mesmo para todas (BR39). */
  setlists: Map<string, StoredSetlist>;
  /** ID da data do evento → quem está na escala dela (BR59). */
  rosters: Map<string, StoredRosterEntry[]>;
  playlists: StoredPlaylist[];
  /** Os templates de momentos de cada conta (BR73). */
  readonly momentTemplates: Map<string, Map<string, MomentTemplate>>;
  /** As cópias enviadas para todos, na ordem de chegada (BR78). */
  templateSubmissions: StoredTemplateSubmission[];
  templateAudit: StoredTemplateDecision[];
  /** ID da conta → ID da música → o lembrete particular (BR72). */
  songNotes: Map<string, Map<string, string>>;
  /** Links de repertório (BR40); o servidor real guarda só o hash do código (ADR-041). */
  setlistShares: StoredSetlistShare[];
  guestLinks: StoredGuestLink[];
  /** Quantos convites de evento já foram gerados, mesmo os desativados. */
  guestLinksCreated: number;
  guests: StoredGuest[];
  reports: SongReport[];
  audit: AuditEntry[];
  /** Código secreto → ID do convite. O servidor real guarda só o hash (BR13). */
  invitationCodes: Map<string, string>;
  /** O último pedido de preenchimento de links (ADR-032). */
  linkFill: LinkFillRequest | null;
}

/** Cópia profunda de dados JSON, para nunca expor o estado interno. */
export const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

const PUBLISHED_AT = '2026-11-28T15:00:00.000Z';

/** Os locais dos eventos de demonstração, como a migração faz com os eventos antigos. */
function placesOfFixtureEvents() {
  const locations: StoredLocation[] = [];
  const eventLocations = new Map(
    eventFixtures.map((event) => {
      const place = { ministryId: event.ministryId, name: event.location };
      const stored = findOrCreateLocation(
        locations,
        place,
        () => `location-${locations.length + 1}`,
      );
      return [event.id, stored.id];
    }),
  );
  return { locations, eventLocations };
}

const copyOfRosters = () =>
  new Map(rosterFixtures.map(({ eventId, entries }) => [eventId, copy([...entries])]));

export function createDatabase(now: Date): MockDatabase {
  const shifted = demoShift(now);
  return {
    currentUserId: null,
    googleLinked: new Set(),
    notificationPreferences: new Map(),
    signupNotices: new Map(),
    users: copy([...userFixtures]),
    ministries: copy([...ministryFixtures]),
    memberships: new Map(
      membershipFixtures.map((m) => [
        m.ministryId,
        {
          roles: copy([...m.roles]),
          members: copy([...m.members]),
          invitations: m.invitations.map((invitation) => ({
            ...invitation,
            createdAt: shifted(invitation.createdAt),
            expiresAt: invitation.expiresAt && shifted(invitation.expiresAt),
          })),
          leftAt: new Map(),
        },
      ]),
    ),
    events: eventFixtures.map((event) => ({ ...event, startsAt: shifted(event.startsAt) })),
    recurrences: [],
    occurrences: new Map(),
    ...placesOfFixtureEvents(),
    songs: copy([...songFixtures]),
    versionCreators: new Map(),
    mainSongIds: new Map(versionFixtures.map(({ songId, mainId }) => [songId, mainId])),
    versionKinds: new Map(versionFixtures.map(({ songId, kind }) => [songId, kind])),
    liturgy: liturgyFixtures,
    setlists: new Map(
      setlistFixtures.map((s) => [
        s.eventId,
        {
          draft: { items: copy([...s.draft]) },
          draftVersion: 1,
          revisions: s.published
            ? [
                {
                  id: `${s.eventId}-rev-1`,
                  number: 1,
                  items: copy([...s.published]),
                  publishedAt: PUBLISHED_AT,
                  publishedBy: 'user-ana',
                },
              ]
            : [],
          publications: new Map(),
        },
      ]),
    ),
    rosters: copyOfRosters(),
    playlists: [],
    momentTemplates: new Map(),
    templateSubmissions: [],
    templateAudit: [],
    songNotes: new Map(),
    guestLinks: [],
    guestLinksCreated: 0,
    guests: [],
    // A Missa das 10h da paróquia já tem um link, para a demonstração abrir o repertório recebido.
    setlistShares: [
      {
        code: MOCK_IDS.sharedSetlists.sundayMass,
        eventId: MOCK_IDS.events.sundayMass,
        ministryId: MOCK_IDS.ministries.parish,
        createdAt: '2026-11-29T15:00:00.000Z',
      },
    ],
    reports: copy([...reportFixtures]),
    audit: [],
    linkFill: null,
    // Nas fixtures o código é o próprio ID, para a demonstração poder ser digitada.
    invitationCodes: new Map(
      membershipFixtures.flatMap((m) => m.invitations.map(({ id }) => [id, id] as const)),
    ),
  };
}
