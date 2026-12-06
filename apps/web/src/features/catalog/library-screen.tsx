'use client';

import { queryKeys, type SongSearchInput } from '@missa/api-client';
import {
  LITURGICAL_MOMENTS,
  LITURGICAL_SEASONS,
  momentLabels,
  seasonLabels,
  type LiturgicalMoment,
  type LiturgicalSeason,
} from '@missa/domain';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { PageHeader } from '../../components/page-header';
import { EmptyState, ErrorState, LoadingState } from '../../components/states';
import { Button, ButtonLink } from '../../components/ui/button';
import { SelectField, TextField } from '../../components/ui/field';
import { useApi, useApiMode } from '@missa/app-core';

const PAGE_SIZE = 10;

interface Filters {
  query: string;
  moment: LiturgicalMoment | '';
  season: LiturgicalSeason | '';
}

const EMPTY_FILTERS: Filters = { query: '', moment: '', season: '' };

function toSearch({ query, moment, season }: Filters, page: number): SongSearchInput {
  return {
    query,
    page,
    pageSize: PAGE_SIZE,
    ...(moment ? { moment } : {}),
    ...(season ? { season } : {}),
  };
}

/** Biblioteca pública de cifras publicadas (RF05, RF06). */
export function LibraryScreen() {
  const api = useApi();
  const demo = useApiMode() === 'demo';
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const input = toSearch(filters, page);
  const results = useQuery({
    queryKey: queryKeys.songs(input),
    queryFn: () => api.songs.search(input),
    placeholderData: keepPreviousData,
  });
  const totalPages = Math.max(1, Math.ceil((results.data?.total ?? 0) / PAGE_SIZE));

  const change = (next: Partial<Filters>) => {
    setFilters((current) => ({ ...current, ...next }));
    setPage(1);
  };

  return (
    <>
      <PageHeader
        title="Biblioteca"
        description={
          <p>Cifras {demo ? 'fictícias ' : ''}publicadas para qualquer pessoa cadastrada.</p>
        }
        actions={<ButtonLink href="/songs/new">Contribuir com cifra</ButtonLink>}
      />
      <div className="mb-4 grid gap-3 md:grid-cols-[2fr_1fr_1fr]">
        <TextField
          label="Buscar por título ou artista"
          type="search"
          value={filters.query}
          onChange={(e) => change({ query: e.currentTarget.value })}
        />
        <SelectField
          label="Momento"
          value={filters.moment}
          onChange={(e) => change({ moment: e.currentTarget.value as Filters['moment'] })}
        >
          <option value="">Todos</option>
          {LITURGICAL_MOMENTS.map((moment) => (
            <option key={moment} value={moment}>
              {momentLabels[moment]}
            </option>
          ))}
        </SelectField>
        <SelectField
          label="Tempo litúrgico"
          value={filters.season}
          onChange={(e) => change({ season: e.currentTarget.value as Filters['season'] })}
        >
          <option value="">Todos</option>
          {LITURGICAL_SEASONS.map((season) => (
            <option key={season} value={season}>
              {seasonLabels[season]}
            </option>
          ))}
        </SelectField>
      </div>
      {results.isPending && <LoadingState label="Buscando músicas" />}
      {results.isError && (
        <ErrorState error={results.error} onRetry={() => void results.refetch()} />
      )}
      {results.data?.total === 0 && (
        <EmptyState
          title="Nenhuma música encontrada"
          message="Ajuste a busca ou os filtros, ou contribua com uma cifra autorizada."
        />
      )}
      {results.data && results.data.total > 0 && (
        <>
          <ul aria-label="Músicas" className="panel divided px-4">
            {results.data.items.map((song) => (
              <li key={song.id}>
                <Link href={`/songs/${song.id}`} className="grid gap-0.5 py-3 no-underline">
                  <span className="font-semibold">{song.title}</span>
                  <span className="text-sm text-muted-foreground">{song.artist}</span>
                  {song.tags.moments.length > 0 && (
                    <span className="rubric">
                      {song.tags.moments.map((moment) => momentLabels[moment]).join(' · ')}
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
          <nav
            aria-label="Páginas"
            className="mt-4 flex flex-wrap items-center justify-between gap-3"
          >
            <Button variant="outline" disabled={page === 1} onClick={() => setPage(page - 1)}>
              Página anterior
            </Button>
            <span aria-live="polite" className="text-sm text-muted-foreground">
              Página {page} de {totalPages}
            </span>
            <Button
              variant="outline"
              disabled={page >= totalPages}
              onClick={() => setPage(page + 1)}
            >
              Próxima página
            </Button>
          </nav>
        </>
      )}
    </>
  );
}
