import { ApiError } from '../errors';
import type { ApiClient, SessionApi } from '../ports';
import { createHttpEventsApi } from './events';
import type { AuthorizedRequests } from './http';
import { createHttpLiturgyApi } from './liturgy';
import { createHttpMinistriesApi } from './ministries';
import { createHttpOfflineApi } from './offline';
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
    songs: createHttpSongsApi(session.send),
    liturgy: createHttpLiturgyApi(session.send),
    setlists: createHttpSetlistsApi(session.send),
    offline: createHttpOfflineApi(session.send),
    plans: { list: unavailable, mine: unavailable },
    moderation: {
      queue: unavailable,
      get: unavailable,
      review: unavailable,
      takeDown: unavailable,
      dismissReports: unavailable,
    },
  };
}
