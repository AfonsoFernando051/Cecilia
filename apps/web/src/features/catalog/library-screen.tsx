'use client';

import { useApiMode, useMessages } from '@missa/app-core';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect } from 'react';
import { PageHeader } from '../../components/page-header';
import { ButtonLink } from '../../components/ui/button';
import { changeFilters, libraryHref, parseLibraryFilters, showsResults } from './library-filters';
import { LibraryHome } from './library-home';
import { rememberLibraryHref } from './library-location';
import { LibraryResults, type Navigate } from './library-results';
import { LibrarySearch } from './library-search';

/**
 * Biblioteca pública de cifras publicadas (RF05, RF06). O endereço guarda a busca, os filtros
 * e a página: o "Voltar" do navegador e o da música chegam ao mesmo lugar.
 */
export function LibraryScreen() {
  const t = useMessages();
  const demo = useApiMode() === 'demo';
  const filters = parseLibraryFilters(useSearchParams());
  const href = libraryHref(filters);

  useEffect(() => rememberLibraryHref(href), [href]);

  // O Next acompanha o histórico do navegador, sem pedir a página de novo ao servidor.
  const navigate = useCallback<Navigate>((next, mode) => {
    window.history[mode === 'push' ? 'pushState' : 'replaceState'](null, '', libraryHref(next));
  }, []);
  // A primeira letra abre uma entrada no histórico; as seguintes a atualizam.
  const search = (query: string) =>
    navigate(changeFilters(filters, { query }), showsResults(filters) ? 'replace' : 'push');

  return (
    <>
      <PageHeader
        title={t.navigation.library}
        description={<p>{demo ? t.library.demoDescription : t.library.description}</p>}
        actions={
          <ButtonLink variant="outline" href="/songs/new">
            {t.library.contribute}
          </ButtonLink>
        }
      />
      <LibrarySearch query={filters.query} onSearch={search} />
      {showsResults(filters) ? (
        <LibraryResults filters={filters} navigate={navigate} />
      ) : (
        <LibraryHome />
      )}
    </>
  );
}
