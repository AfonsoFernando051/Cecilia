'use client';

import { useLocationSuggestions, useMessages } from '@missa/app-core';
import { useId, useState, type KeyboardEvent } from 'react';
import { TextField } from '../../components/ui/field';
import { cn } from '../../lib/utils';

interface LocationFieldProps {
  readonly ministryId: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly error?: string | null | undefined;
}

/**
 * Campo "Local" com os locais já usados pelo ministério (padrão ARIA de caixa de
 * combinação). O texto digitado vale mesmo sem escolher uma sugestão.
 */
export function LocationField({ ministryId, value, onChange, error }: LocationFieldProps) {
  const t = useMessages();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const listId = useId();
  const { suggestions, announcement, failed } = useLocationSuggestions({
    ministryId,
    text: value,
    enabled: open,
  });
  const expanded = suggestions.length > 0;
  const optionId = (index: number) => `${listId}-${index}`;

  const close = () => {
    setOpen(false);
    setActive(-1);
  };
  const choose = (name: string) => {
    onChange(name);
    close();
  };
  const move = (step: number) =>
    setActive((current) => (current + step + suggestions.length) % suggestions.length);

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape' && expanded) {
      event.preventDefault();
      return close();
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!expanded) return setOpen(true);
      return move(event.key === 'ArrowDown' ? 1 : -1);
    }
    const chosen = suggestions[active];
    if (event.key === 'Enter' && chosen) {
      // Escolhe a sugestão em vez de enviar o formulário.
      event.preventDefault();
      choose(chosen.name);
    }
  };

  return (
    <div className="grid gap-1.5">
      <TextField
        label={t.events.location}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={expanded}
        aria-controls={expanded ? listId : undefined}
        aria-activedescendant={expanded && active >= 0 ? optionId(active) : undefined}
        autoComplete="off"
        value={value}
        hint={t.events.locationHint}
        error={error}
        onChange={(event) => {
          onChange(event.currentTarget.value);
          setOpen(true);
          setActive(-1);
        }}
        onFocus={() => setOpen(true)}
        onBlur={close}
        onKeyDown={onKeyDown}
      />
      {expanded && (
        <ul
          id={listId}
          role="listbox"
          aria-label={t.events.usedLocations}
          className="panel divided"
        >
          {suggestions.map((location, index) => (
            // O foco fica no campo; o teclado percorre as opções por `aria-activedescendant`.
            <li
              key={location.id}
              id={optionId(index)}
              role="option"
              aria-selected={index === active}
              className={cn(
                'flex min-h-11 cursor-pointer items-center px-3 hover:bg-accent',
                index === active && 'bg-accent font-semibold',
              )}
              // Mantém o foco no campo, para o `blur` não fechar a lista antes do clique.
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => choose(location.name)}
            >
              {location.name}
            </li>
          ))}
        </ul>
      )}
      <p role="status" className="sr-only">
        {announcement}
      </p>
      {failed && <p className="field-hint">{t.events.locationsUnavailable}</p>}
    </div>
  );
}
