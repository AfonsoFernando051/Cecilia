'use client';

import type { LucideIcon } from 'lucide-react';
import { useId } from 'react';
import { cn } from '../../lib/utils';

export interface FilterOption<Value extends string> {
  readonly value: Value;
  readonly label: string;
  /** Só as categorias têm ícone, o mesmo dos cartões do início da Biblioteca. */
  readonly icon?: LucideIcon;
  /** Resenha/Fraternidade fica em tom neutro, por ser de fora da liturgia. */
  readonly neutral?: boolean;
}

interface FilterGroupProps<Value extends string> {
  readonly label: string;
  readonly options: readonly FilterOption<Value>[];
  /** O valor escolhido, ou `''` quando nenhum. */
  readonly selected: Value | '';
  /** Escolher o marcado de novo o desmarca. */
  readonly onSelect: (value: Value | '') => void;
}

/**
 * Os filtros da Biblioteca como botões, e não como lista de opções: a categoria segue com os
 * mesmos botões do início. No celular a fileira rola de lado; a partir de 768 px, quebra a linha.
 */
export function FilterGroup<Value extends string>({
  label,
  options,
  selected,
  onSelect,
}: FilterGroupProps<Value>) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className="grid min-w-0 gap-2">
      <span id={id} className="text-sm font-semibold">
        {label}
      </span>
      <ul className="-mx-4 -my-1 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:overflow-visible md:px-0">
        {options.map(({ value, label: name, icon: Icon, neutral }) => {
          const active = value === selected;
          return (
            <li key={value} className="shrink-0">
              <button
                type="button"
                aria-pressed={active}
                onClick={() => onSelect(active ? '' : value)}
                className={cn(
                  'inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl border text-sm font-semibold whitespace-nowrap',
                  Icon ? 'ps-2 pe-3.5' : 'px-4',
                  active
                    ? 'border-primary bg-primary text-primary-foreground hover:bg-primary-hover'
                    : 'border-border bg-card text-foreground hover:bg-accent',
                )}
              >
                {Icon && (
                  <span
                    className={cn(
                      'grid size-7 place-items-center rounded-lg',
                      active && 'bg-primary-foreground text-primary',
                      !active && neutral && 'bg-muted text-foreground',
                      !active && !neutral && 'bg-secondary text-secondary-foreground',
                    )}
                  >
                    <Icon aria-hidden size={18} strokeWidth={1.75} />
                  </span>
                )}
                {name}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
