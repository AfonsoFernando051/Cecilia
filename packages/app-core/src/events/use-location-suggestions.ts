'use client';

import { queryKeys, type LocationSuggestion } from '@missa/api-client';
import { useQuery } from '@tanstack/react-query';
import { useApi } from '../platform/services';

/** Textos do campo "Local", iguais na web e no mobile. */
export const LOCATION_HINT =
  'Escolha um local já usado ou digite um novo. Se dois tiverem o mesmo nome, acrescente o bairro, como "Salão paroquial — Santa Luzia".';
export const LOCATIONS_UNAVAILABLE = 'Sugestões indisponíveis agora. Você pode digitar o local.';

/** Aviso da quantidade, para quem não vê a lista aparecer. */
function announce(count: number): string {
  if (count === 0) return '';
  return count === 1 ? '1 local sugerido' : `${count} locais sugeridos`;
}

interface LocationFieldState {
  readonly ministryId: string;
  readonly text: string;
  /** Só consulta enquanto a lista está aberta. */
  readonly enabled: boolean;
}

/** Locais já usados pelo ministério que combinam com o que foi digitado (ADR-011). */
export function useLocationSuggestions({ ministryId, text, enabled }: LocationFieldState) {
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
    announcement: announce(suggestions.length),
    failed: enabled && query.isError,
  };
}
