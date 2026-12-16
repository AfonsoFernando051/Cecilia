import { ApiError } from '../errors';
import type { ApiClient, SessionApi } from '../ports';
import { createHttpAdminApi } from './admin';
import { createHttpEventsApi } from './events';
import type { AuthorizedRequests } from './http';
import { createHttpLiturgyApi } from './liturgy';
import { createHttpMinistriesApi } from './ministries';
import { createHttpModerationApi } from './moderation';
import { createHttpNotificationsApi } from './notifications';
import { createHttpOfflineApi } from './offline';
import { createHttpPlaylistsApi } from './playlists';
import { createHttpRecurrencesApi } from './recurrences';
import { createHttpSharingApi } from './sharing';
import { createHttpSetlistsApi } from './setlists';
import { createHttpSongsApi } from './songs';

const unavailable = async (): Promise<never> => {
  throw new ApiError('unavailable');
};

/**
 * Cliente do modo real (ADR-013). As áreas ainda não ligadas recusam de forma explícita,
 * sem recorrer a dados fictícios.
 */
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
    playlists: createHttpPlaylistsApi(session.send),
    sharing: createHttpSharingApi(session.send),
    plans: { list: unavailable, mine: unavailable },
    moderation: createHttpModerationApi(session.send),
    admin: createHttpAdminApi(session.send),
    notifications: createHttpNotificationsApi(session.send),
  };
}
