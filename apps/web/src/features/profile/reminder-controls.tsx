'use client';

import type { LucideIcon } from 'lucide-react';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { IconTile } from './icon-tile';

interface ReminderProps {
  readonly icon: LucideIcon;
  readonly title: string;
  /** O que o aviso faz, lido depois do nome. */
  readonly note?: string;
  readonly on: boolean;
  readonly onToggle: (on: boolean) => void;
  /** Quando o aviso sai; só aparece com ele ligado. */
  readonly children?: ReactNode;
}

/**
 * Um aviso, num grupo com o nome dele: o interruptor, que vale na hora, e, ligado, as escolhas de
 * quando ele sai. A linha inteira liga e desliga, como as outras linhas do Perfil.
 */
export function Reminder({ icon: Icon, title, note, on, onToggle, children }: ReminderProps) {
  const id = useId();
  const titleId = `${id}-title`;
  const noteId = note ? `${id}-note` : undefined;
  const toggle = useRef<HTMLInputElement>(null);
  const focusInChoices = useRef(false);

  // O salvamento recusado desliga o aviso e tira as escolhas da tela: o foco não some com elas.
  useEffect(() => {
    if (!on && focusInChoices.current) toggle.current?.focus();
    if (!on) focusInChoices.current = false;
  }, [on]);

  return (
    <div role="group" aria-labelledby={titleId} className="grid gap-3 px-3.5 py-3">
      <label className="flex min-h-12 cursor-pointer items-center gap-3 font-normal">
        <IconTile>
          <Icon size={20} strokeWidth={1.75} />
        </IconTile>
        <span className="grid min-w-0 flex-1 gap-px">
          <span id={titleId} className="text-[15px] leading-5 font-bold">
            {title}
          </span>
          {note && (
            <span id={noteId} className="text-[13px] leading-[18px] text-muted-foreground">
              {note}
            </span>
          )}
        </span>
        <input
          ref={toggle}
          type="checkbox"
          role="switch"
          className="switch"
          checked={on}
          aria-labelledby={titleId}
          aria-describedby={noteId}
          onChange={(event) => onToggle(event.currentTarget.checked)}
        />
      </label>
      {on && children && (
        <div
          className="grid gap-3"
          onFocus={() => {
            focusInChoices.current = true;
          }}
          onBlur={() => {
            focusInChoices.current = false;
          }}
        >
          {children}
        </div>
      )}
    </div>
  );
}

interface LeadChoiceProps<Value extends number | null> {
  readonly label: string;
  /** As opções da regra (BR44), na ordem dela. */
  readonly options: readonly Value[];
  readonly value: Value;
  readonly name: (value: Value) => string;
  readonly onChoose: (value: Value) => void;
}

/**
 * Uma escolha entre as opções fixas da regra, em botões de opção à vista: cabem poucas, e ver
 * todas de uma vez é mais rápido que abrir uma lista. As setas do teclado andam entre elas.
 */
export function LeadChoice<Value extends number | null>(props: LeadChoiceProps<Value>) {
  const { label, options, value, name, onChoose } = props;
  const group = useId();
  const labelId = `${group}-label`;
  return (
    <div role="radiogroup" aria-labelledby={labelId} className="grid gap-2">
      <span id={labelId} className="text-sm font-semibold">
        {label}
      </span>
      <div className="flex flex-wrap gap-2">
        {options.map((option, position) => (
          <label key={position} className="choice-chip">
            <input
              type="radio"
              name={group}
              className="sr-only"
              checked={option === value}
              onChange={() => onChoose(option)}
            />
            {name(option)}
          </label>
        ))}
      </div>
    </div>
  );
}
