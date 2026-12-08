'use client';

import { queryKeys, type LocationSuggestion } from '@missa/api-client';
import { useQuery } from '@tanstack/react-query';
import { useApi, useMessages } from '../platform/services';

interface LocationFieldState {
  readonly ministryId: string;
  readonly text: string;
  /** Só consulta enquanto a lista está aberta. */
  readonly enabled: boolean;
}

/** Locais já usados pelo ministério que combinam com o que foi digitado (ADR-011). */
export function useLocationSuggestions({ ministryId, text, enabled }: LocationFieldState) {
  const t = useMessages();
  const api = useApi();
  const search = text.trim();
  const query = useQuery({
    queryKey: queryKeys.locations(ministryId, search),
    queryFn: () => api.events.suggestLocations(ministryId, search),
    enabled,
    // Mantém a lista enquanto a pessoa digita, mas nunca a de outro ministério.
    placeholderData: (previous: LocationSuggestion[] | undefined, previousQuery) =>
      previousQuery?.queryKey[1] === ministryId ? previous : undefined,
  });
  const found = enabled ? (query.data ?? []) : [];
  const suggestions = found.filter((location) => location.name !== search);
  return {
    suggestions,
    // Aviso da quantidade, para quem não vê a lista aparecer.
    announcement: suggestions.length ? t.events.suggestedLocations(suggestions.length) : '',
    failed: enabled && query.isError,
  };
}
