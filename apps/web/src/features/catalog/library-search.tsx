'use client';

import { MAX_QUERY_LENGTH, useMessages, useSearchDraft } from '@missa/app-core';
import { Search } from 'lucide-react';
import { useEffect, useId, type FormEvent } from 'react';
import { leavesByLink } from './leaves-by-link';

interface LibrarySearchProps {
  /** A busca que está no endereço. */
  readonly query: string;
  /** O que o campo busca; sem ele, a Biblioteca inteira. */
  readonly label?: string;
  readonly onSearch: (query: string) => void;
}

export function LibrarySearch({ query, label, onSearch }: LibrarySearchProps) {
  const t = useMessages();
  const id = useId();
  const { draft, change, submit: send, discard } = useSearchDraft(query, onSearch);

  // A busca grava o endereço, e gravá-lo com a ida para outra página em curso cancela a ida: a
  // pessoa tocaria na música e continuaria na Biblioteca (DEM-115).
  useEffect(() => {
    const drop = (event: MouseEvent) => {
      if (leavesByLink(event)) discard();
    };
    document.addEventListener('click', drop, true);
    return () => document.removeEventListener('click', drop, true);
  }, [discard]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    send();
  };

  return (
    <form role="search" onSubmit={submit} className="mb-6 grid max-w-3xl gap-1.5">
      <label htmlFor={id} className="text-base">
        {label ?? t.library.search}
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
          onChange={(event) => change(event.currentTarget.value)}
          className="min-h-14 w-full border-2 border-primary ps-12 text-lg md:min-h-14"
        />
      </div>
    </form>
  );
}
