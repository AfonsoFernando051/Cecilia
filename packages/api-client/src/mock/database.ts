import type {
  Invitation,
  LiturgicalDay,
  Member,
  Ministry,
  MinistryEvent,
  Plan,
  RightsGrant,
  Role,
  SetlistItem,
  SetlistRevision,
  SongReport,
  User,
  VersionPermissions,
} from '@missa/domain';
import { permissionsOf } from '@missa/domain';
import type { AuditEntry, LinkFillRequest } from '../ports';
import { demoShift } from './demo-dates';
import { eventFixtures, setlistFixtures } from './fixtures/events';
import { reportFixtures } from './fixtures/reports';
import { liturgyFixtures } from './fixtures/liturgy';
import { membershipFixtures, ministryFixtures, userFixtures } from './fixtures/people';
import { planFixtures } from './fixtures/plans';
import { songFixtures, type SongFixture } from './fixtures/songs';
import { findOrCreateLocation, type StoredLocation } from './locations';

export interface StoredMembership {
  roles: Role[];
  members: Member[];
  invitations: Invitation[];
}

export interface StoredSetlist {
  draft: SetlistItem[];
  draftVersion: number;
  revisions: SetlistRevision[];
  /** Chave de idempotência → número da revisão publicada. */
  publications: Map<string, number>;
}

/** Estado do "servidor" simulado. Mutável apenas dentro do mock. */
export interface MockDatabase {
  currentUserId: string | null;
  /** Contas que vincularam o Google (ADR-029). */
  googleLinked: Set<string>;
  users: User[];
  ministries: Ministry[];
  memberships: Map<string, StoredMembership>;
  events: MinistryEvent[];
  locations: StoredLocation[];
  /** ID do evento → ID do local. */
  eventLocations: Map<string, string>;
  songs: SongFixture[];
  liturgy: readonly LiturgicalDay[];
  setlists: Map<string, StoredSetlist>;
  plans: readonly Plan[];
  reports: SongReport[];
  audit: AuditEntry[];
  /** Código secreto → ID do convite. O servidor real guarda só o hash (BR13). */
  invitationCodes: Map<string, string>;
  /** ID da versão → autorização registrada ao aprovar (ADR-014). */
  rights: Map<string, RightsGrant>;
  /** O último pedido de preenchimento de links (ADR-032). */
  linkFill: LinkFillRequest | null;
}

/** A autorização das cifras fictícias de demonstração, que representam obras já autorizadas. */
const FIXTURE_RIGHTS: RightsGrant = {
  grantor: 'Autor fictício (demonstração)',
  evidence: 'Autorização fictícia de demonstração',
  attribution: 'Cifra fictícia, criada para a demonstração.',
  territory: ['world'],
  expiresOn: null,
  uses: { display: true, transposition: true, offline: true, pdfExport: false },
};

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

export function createDatabase(now: Date): MockDatabase {
  const shifted = demoShift(now);
  return {
    currentUserId: null,
    googleLinked: new Set(),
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
            expiresAt: shifted(invitation.expiresAt),
          })),
        },
      ]),
    ),
    events: eventFixtures.map((event) => ({ ...event, startsAt: shifted(event.startsAt) })),
    ...placesOfFixtureEvents(),
    songs: copy([...songFixtures]),
    liturgy: liturgyFixtures,
    setlists: new Map(
      setlistFixtures.map((s) => [
        s.eventId,
        {
          draft: copy([...s.draft]),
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
    plans: planFixtures,
    reports: copy([...reportFixtures]),
    audit: [],
    linkFill: null,
    // Nas fixtures o código é o próprio ID, para a demonstração poder ser digitada.
    invitationCodes: new Map(
      membershipFixtures.flatMap((m) => m.invitations.map(({ id }) => [id, id] as const)),
    ),
    rights: new Map(
      songFixtures.flatMap(({ versions }) =>
        versions
          .filter((version) => version.status === 'published')
          .map((version) => [version.id, FIXTURE_RIGHTS] as const),
      ),
    ),
  };
}

/** O que a autorização registrada de uma versão permite hoje, além da exibição (ADR-014). */
export function permissionsOfVersion(
  db: MockDatabase,
  versionId: string,
  today: string,
): VersionPermissions {
  const grant = db.rights.get(versionId);
  return permissionsOf(
    grant
      ? {
          transposition: grant.uses.transposition,
          offline: grant.uses.offline,
          pdfExport: grant.uses.pdfExport,
          expiresOn: grant.expiresOn,
        }
      : null,
    today,
  );
}
