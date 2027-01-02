import type { ApiClient, SessionApi } from '../ports';
import { createHttpAdminApi } from './admin';
import { createHttpEventGuestsApi } from './event-guests';
import { createHttpEventsApi } from './events';
import type { AuthorizedRequests } from './http';
import { createHttpLiturgyApi } from './liturgy';
import { createHttpManualApi } from './manual';
import { createHttpMinistriesApi } from './ministries';
import { createHttpModerationApi } from './moderation';
import { createHttpSongImportsApi } from './song-imports';
import { createHttpNotificationsApi } from './notifications';
import { createHttpOfflineApi } from './offline';
import { createHttpPlansApi } from './plans';
import { createHttpMomentTemplatesApi } from './moment-templates';
import { createHttpPlaylistsApi } from './playlists';
import { createHttpRecurrencesApi } from './recurrences';
import { createHttpRostersApi } from './rosters';
import { createHttpSharingApi } from './sharing';
import { createHttpSetlistsApi } from './setlists';
import { createHttpSongNotesApi } from './song-notes';
import { createHttpSongsApi } from './songs';

/** Cliente do modo real (ADR-013): toda área fala com o servidor, sem dados fictícios. */
export function createRealApiClient(session: SessionApi & AuthorizedRequests): ApiClient {
  return {
    session,
    ministries: createHttpMinistriesApi(session.send),
    events: createHttpEventsApi(session.send),
    recurrences: createHttpRecurrencesApi(session.send),
    songs: createHttpSongsApi(session.send),
    liturgy: createHttpLiturgyApi(session.send),
    setlists: createHttpSetlistsApi(session.send),
    offline: createHttpOfflineApi(session.send),
    momentTemplates: createHttpMomentTemplatesApi(session.send),
    playlists: createHttpPlaylistsApi(session.send),
    sharing: createHttpSharingApi(session.send, session.sendPublic),
    guests: createHttpEventGuestsApi(session.send, session.sendPublic),
    plans: createHttpPlansApi(session.send),
    moderation: createHttpModerationApi(session.send),
    songImports: createHttpSongImportsApi(session.send),
    admin: createHttpAdminApi(session.send),
    notifications: createHttpNotificationsApi(session.send),
    rosters: createHttpRostersApi(session.send),
    songNotes: createHttpSongNotesApi(session.send),
    manual: createHttpManualApi(session.sendPublic),
  };
}
