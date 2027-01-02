import type { SongTags } from '@missa/domain';
import type { ApiErrorKind } from '../errors';
import type { ApiClient } from '../ports';
import { createContext, type MockSettings } from './context';
import { createDatabase, type MockDatabase } from './database';
import { createNotificationsApi } from './modules/notifications';
import { createAdminApi } from './modules/admin';
import { createEventGuestsApi } from './modules/event-guests';
import { createEventsApi } from './modules/events';
import { createLiturgyApi } from './modules/liturgy';
import { createMinistriesApi } from './modules/ministries';
import { createModerationApi } from './modules/moderation';
import { createOfflineApi } from './modules/offline';
import { createPlansApi } from './modules/plans';
import { createMomentTemplatesApi } from './modules/moment-templates';
import { createPlaylistsApi } from './modules/playlists';
import { createRecurrencesApi } from './modules/recurrences';
import { createRostersApi } from './modules/rosters';
import { createSessionApi } from './modules/session';
import { createSetlistsApi } from './modules/setlists';
import { createSharingApi } from './modules/sharing';
import { createSongImportsApi } from './modules/song-imports';
import { createSongNotesApi } from './modules/song-notes';
import { createSongsApi } from './modules/songs';

export type { MockSettings } from './context';

export interface MockControls {
  set(settings: Partial<MockSettings>): void;
  get(): MockSettings;
  /** Troca o usuário da sessão simulada (ferramentas da demonstração). */
  signInAs(userId: string): Promise<void>;
  /** Volta todos os dados às fixtures e encerra a sessão. */
  reset(): void;
  subscribe(listener: () => void): () => void;
}

export interface MockApiClient {
  readonly client: ApiClient;
  readonly controls: MockControls;
}

export interface MockOptions {
  readonly latencyMs?: number;
  readonly now?: () => Date;
  /** Os textos são do app, que os passa na composição; sem isso, o registro leva os códigos. */
  readonly describeTags?: (tags: SongTags) => string;
}

const DEFAULT_LATENCY_MS = 250;

/** Cliente de API simulado, em memória. Nenhum dado sai do dispositivo. */
export function createMockApiClient(options: MockOptions = {}): MockApiClient {
  const now = options.now ?? (() => new Date());
  let db: MockDatabase = createDatabase(now());
  let settings: MockSettings = {
    offline: false,
    failNext: null,
    emptyCatalog: false,
    latencyMs: options.latencyMs ?? DEFAULT_LATENCY_MS,
  };
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((listener) => listener());

  const consumeFailure = (): ApiErrorKind | null => {
    const failure = settings.failNext;
    if (failure) settings = { ...settings, failNext: null };
    return failure;
  };

  const ctx = createContext({
    getDb: () => db,
    getSettings: () => settings,
    consumeFailure,
    now,
    describeTags:
      options.describeTags ??
      (({ moments, seasons, themes, genres }) =>
        [...moments, ...seasons, ...themes, ...genres].join(', ')),
  });

  const client: ApiClient = {
    session: createSessionApi(ctx),
    ministries: createMinistriesApi(ctx),
    events: createEventsApi(ctx),
    recurrences: createRecurrencesApi(ctx),
    songs: createSongsApi(ctx),
    liturgy: createLiturgyApi(ctx),
    setlists: createSetlistsApi(ctx),
    offline: createOfflineApi(ctx),
    momentTemplates: createMomentTemplatesApi(ctx),
    playlists: createPlaylistsApi(ctx),
    sharing: createSharingApi(ctx),
    guests: createEventGuestsApi(ctx),
    plans: createPlansApi(ctx),
    moderation: createModerationApi(ctx),
    songImports: createSongImportsApi(ctx, createSongsApi(ctx)),
    admin: createAdminApi(ctx),
    notifications: createNotificationsApi(ctx),
    rosters: createRostersApi(ctx),
    songNotes: createSongNotesApi(ctx),
  };

  const controls: MockControls = {
    set(next) {
      settings = { ...settings, ...next };
      notify();
    },
    get: () => settings,
    async signInAs(userId) {
      db.currentUserId = userId;
      notify();
    },
    reset() {
      db = createDatabase(now());
      notify();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };

  return { client, controls };
}
