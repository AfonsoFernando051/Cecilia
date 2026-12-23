'use client';

import { changeFilters, showsResults, useApiMode, useMessages } from '@missa/app-core';
import { useSearchParams } from 'next/navigation';
import { useCallback } from 'react';
import { PageHeader } from '../../components/page-header';
import { ButtonLink } from '../../components/ui/button';
import { libraryHref, parseLibraryFilters } from './library-filters';
import { LibraryHome } from './library-home';
import { LibraryResults, type Navigate } from './library-results';
import { LibrarySearch } from './library-search';

/**
 * Biblioteca pública de cifras publicadas (RF05, RF06). O endereço guarda a busca, os filtros
 * e a página, e a música aberta daqui os leva no seu: o "Voltar" do navegador e o da música
 * chegam ao mesmo lugar.
 */
export function LibraryScreen() {
  const t = useMessages();
  const demo = useApiMode() === 'demo';
  const filters = parseLibraryFilters(useSearchParams());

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
