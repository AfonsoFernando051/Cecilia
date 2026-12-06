import { ApiError } from '../errors';
import type { ApiClient, SessionApi } from '../ports';
import { createHttpEventsApi } from './events';
import type { AuthorizedRequests } from './http';
import { createHttpMinistriesApi } from './ministries';

const unavailable = async (): Promise<never> => {
  throw new ApiError('unavailable');
};

/**
 * Cliente do modo real: identidade, ministérios e eventos vêm da API (ADR-013). As áreas
 * ainda não ligadas recusam de forma explícita, sem recorrer a dados fictícios.
 */
export function createRealApiClient(session: SessionApi & AuthorizedRequests): ApiClient {
  return {
    session,
    ministries: createHttpMinistriesApi(session.send),
    events: createHttpEventsApi(session.send),
    songs: {
      search: unavailable,
      get: unavailable,
      getVersion: unavailable,
      submit: unavailable,
      proposeVersion: unavailable,
      report: unavailable,
    },
    liturgy: { day: unavailable, month: unavailable, suggestions: unavailable },
    setlists: { get: unavailable, saveDraft: unavailable, publish: unavailable },
    offline: { manifest: unavailable },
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
