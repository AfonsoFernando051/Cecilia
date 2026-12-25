'use client';

import { queryKeys } from '@missa/api-client';
import { seriesIdOf, type MinistryEvent } from '@missa/domain';
import { useQuery } from '@tanstack/react-query';
import { useFeatures } from '../platform/features';
import { useApi } from '../platform/services';

export interface SetlistPublication {
  /** O modo músico só existe para repertório publicado. */
  readonly published: boolean;
  /** Ainda não se sabe; uma leitura que falhou não conta, e vale como não publicado. */
  readonly loading: boolean;
}

/** Se o repertório do evento já foi publicado; as datas do mesmo evento o dividem (BR39). */
export function useSetlistPublication(event: MinistryEvent | null): SetlistPublication {
  const api = useApi();
  const features = useFeatures();
  const setlistId = event ? seriesIdOf(event) : '';
  const setlist = useQuery({
    queryKey: queryKeys.setlist(setlistId),
    queryFn: () => api.setlists.get(setlistId),
    enabled: features.setlists && event !== null,
  });
  return { published: Boolean(setlist.data?.published), loading: setlist.isLoading };
}
