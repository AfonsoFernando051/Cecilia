import type { Capability, MinistryEvent, SongTags, User } from '@missa/domain';
import { memberCan, seriesIdOf } from '@missa/domain';
import { ApiError, type ApiErrorKind } from '../errors';
import type { MockDatabase, StoredMembership } from './database';

export interface MockSettings {
  /** Simula ausência de rede: toda chamada falha com `network`. */
  readonly offline: boolean;
  /** Faz apenas a próxima chamada falhar com o erro indicado. */
  readonly failNext: ApiErrorKind | null;
  /** Simula catálogo sem músicas. */
  readonly emptyCatalog: boolean;
  readonly latencyMs: number;
}

export interface MockContext {
  db(): MockDatabase;
  settings(): MockSettings;
  now(): Date;
  /** Como os momentos e tempos aparecem no registro da moderação. */
  describeTags(tags: SongTags): string;
  createId(prefix: string): string;
  /** Latência e falhas configuradas; chamado no início de toda operação. */
  simulate(): Promise<void>;
  requireUser(): User;
  requireMembership(ministryId: string): StoredMembership;
  /** Para ler o evento: quem é do ministério ou foi convidado a tocar nele (BR62). */
  requireEventReader(event: MinistryEvent): void;
  can(ministryId: string, capability: Capability): boolean;
  requireCapability(ministryId: string, capability: Capability): void;
}

interface ContextOptions {
  readonly getDb: () => MockDatabase;
  readonly getSettings: () => MockSettings;
  readonly consumeFailure: () => ApiErrorKind | null;
  readonly now: () => Date;
  readonly describeTags: (tags: SongTags) => string;
}

const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function createContext(options: ContextOptions): MockContext {
  let sequence = 0;

  const requireUser = (): User => {
    const db = options.getDb();
    const user = db.users.find((u) => u.id === db.currentUserId);
    if (!user) throw new ApiError('unauthorized');
    return user;
  };

  const activeMember = (ministryId: string) => {
    const user = requireUser();
    const membership = options.getDb().memberships.get(ministryId);
    const member = membership?.members.find((m) => m.userId === user.id && m.status === 'active');
    return { membership, member };
  };

  const context: MockContext = {
    db: options.getDb,
    settings: options.getSettings,
    now: options.now,
    describeTags: options.describeTags,
    createId: (prefix) => {
      sequence += 1;
      return `${prefix}-${options.now().getTime().toString(36)}-${sequence}`;
    },
    async simulate() {
      const { latencyMs, offline } = options.getSettings();
      if (latencyMs > 0) await delay(latencyMs);
      if (offline) throw new ApiError('network');
      const failure = options.consumeFailure();
      if (failure) throw new ApiError(failure);
    },
    requireUser,
    requireMembership(ministryId) {
      const { membership, member } = activeMember(ministryId);
      if (!membership) throw new ApiError('not_found');
      if (!member) throw new ApiError('forbidden');
      return membership;
    },
    requireEventReader(event) {
      const user = requireUser();
      const invited = options
        .getDb()
        .guests.some(
          (guest) =>
            guest.userId === user.id &&
            guest.seriesId === seriesIdOf(event) &&
            guest.ministryId === event.ministryId &&
            guest.removedAt === null,
        );
      if (!invited) context.requireMembership(event.ministryId);
    },
    can(ministryId, capability) {
      const { membership, member } = activeMember(ministryId);
      return membership ? memberCan(member, membership.roles, capability) : false;
    },
    requireCapability(ministryId, capability) {
      context.requireMembership(ministryId);
      if (!context.can(ministryId, capability)) throw new ApiError('forbidden');
    },
  };
  return context;
}
