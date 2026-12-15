'use client';

import { useMessages } from '@missa/app-core';
import { Search } from 'lucide-react';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { MAX_QUERY_LENGTH } from './library-filters';

/** Espera a pessoa parar de digitar antes de consultar o acervo. */
const TYPING_PAUSE_MS = 300;

interface LibrarySearchProps {
  /** A busca que está no endereço. */
  readonly query: string;
  readonly onSearch: (query: string) => void;
}

export function LibrarySearch({ query, onSearch }: LibrarySearchProps) {
  const t = useMessages();
  const id = useId();
  const [draft, setDraft] = useState(query);
  const sent = useRef(query);
  const search = useRef(onSearch);

  useEffect(() => {
    search.current = onSearch;
  });

  const send = (value: string) => {
    if (value === sent.current) return;
    sent.current = value;
    search.current(value);
  };

  // O endereço mudou por fora: "Voltar", "Limpar filtros" ou o link da seção. O eco do que
  // este campo mesmo mandou não conta, para não desfazer o que a pessoa continua digitando.
  useEffect(() => {
    if (query === sent.current) return;
    sent.current = query;
    setDraft(query);
  }, [query]);

  useEffect(() => {
    const timer = window.setTimeout(() => send(draft), TYPING_PAUSE_MS);
    return () => window.clearTimeout(timer);
    // `send` só lê referências: a pausa recomeça apenas quando o texto muda.
  }, [draft]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    send(draft);
  };

  return (
    <form role="search" onSubmit={submit} className="mb-6 grid max-w-3xl gap-1.5">
      <label htmlFor={id} className="text-base">
        {t.library.search}
      </label>
      <div className="relative grid">
        <Search
          aria-hidden
          size={22}
          strokeWidth={1.75}
          className="pointer-events-none absolute start-4 top-1/2 -translate-y-1/2 text-primary"
        />
        <input
          id={id}
          type="search"
          autoComplete="off"
          maxLength={MAX_QUERY_LENGTH}
          enterKeyHint="search"
          value={draft}
          onChange={(event) => setDraft(event.currentTarget.value)}
          className="min-h-14 w-full border-2 border-primary ps-12 text-lg md:min-h-14"
        />
      </div>
    </form>
  );
}
