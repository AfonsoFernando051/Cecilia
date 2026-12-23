import { queryKeys } from '@missa/api-client';
import { seriesIdOf, type MinistryEvent } from '@missa/domain';
import type { QueryClient } from '@tanstack/react-query';

/**
 * Mudar o título ou o ministério de uma data muda também as outras do mesmo evento (BR39): as que
 * já foram abertas são buscadas de novo. A que mudou já está em dia.
 */
export const refreshOtherDates = (queryClient: QueryClient, changed: MinistryEvent) =>
  queryClient.invalidateQueries({
    queryKey: queryKeys.anyEvent,
    predicate: ({ state }) => {
      const opened = state.data as MinistryEvent | undefined;
      return (
        opened !== undefined &&
        opened.id !== changed.id &&
        seriesIdOf(opened) === seriesIdOf(changed)
      );
    },
  });
