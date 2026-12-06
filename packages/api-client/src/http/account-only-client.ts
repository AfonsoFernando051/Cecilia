import { ApiError } from '../errors';
import type { ApiClient, SessionApi } from '../ports';

const unavailable = async (): Promise<never> => {
  throw new ApiError('unavailable');
};

/**
 * Cliente do modo real enquanto só a identidade está ligada à API (DEM-010). As demais
 * áreas recusam de forma explícita, sem recorrer a dados fictícios.
 */
export function createAccountOnlyApiClient(session: SessionApi): ApiClient {
  return {
    session,
    ministries: {
      listMine: unavailable,
      get: unavailable,
      create: unavailable,
      applyChange: unavailable,
      createInvitation: unavailable,
      revokeInvitation: unavailable,
      acceptInvitation: unavailable,
    },
    events: {
      suggestLocations: unavailable,
      list: unavailable,
      get: unavailable,
      create: unavailable,
      update: unavailable,
      cancel: unavailable,
    },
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
