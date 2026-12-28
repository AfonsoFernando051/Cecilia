'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/** Espera a pessoa parar de digitar antes de consultar o acervo. */
export const TYPING_PAUSE_MS = 300;

/**
 * O texto do campo de busca da Biblioteca, que só vira busca depois de uma pausa na digitação
 * ou quando é enviado.
 */
export function useSearchDraft(query: string, onSearch: (query: string) => void) {
  const [draft, setDraft] = useState(query);
  const sent = useRef(query);
  const search = useRef(onSearch);

  useEffect(() => {
    search.current = onSearch;
  });

  const send = useCallback((value: string) => {
    if (value === sent.current) return;
    sent.current = value;
    search.current(value);
  }, []);

  // A busca mudou por fora: "Voltar", "Limpar filtros" ou um atalho. O eco do que este campo
  // mesmo mandou não conta, para não desfazer o que a pessoa continua digitando.
  useEffect(() => {
    if (query === sent.current) return;
    sent.current = query;
    setDraft(query);
  }, [query]);

  useEffect(() => {
    const timer = setTimeout(() => send(draft), TYPING_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [draft, send]);

  /** Desiste do que ainda não virou busca: o campo volta à busca que está na tela. */
  const discard = useCallback(() => setDraft(sent.current), []);

  return { draft, change: setDraft, submit: () => send(draft), discard };
}
