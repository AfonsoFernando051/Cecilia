'use client';

import { useId } from 'react';

interface TagCheckboxesProps<Tag extends string> {
  readonly legend: string;
  readonly hint?: string;
  readonly options: readonly Tag[];
  readonly labels: Readonly<Record<Tag, string>>;
  readonly selected: readonly Tag[];
  readonly onChange: (selected: Tag[]) => void;
}

/** Marcação de vários itens de uma lista fixa, como momentos e tempos. */
export function TagCheckboxes<Tag extends string>(props: TagCheckboxesProps<Tag>) {
  const { legend, hint, options, labels, selected, onChange } = props;
  const hintId = useId();
  return (
    <fieldset className="grid gap-2" aria-describedby={hint ? hintId : undefined}>
      <legend className="text-sm font-semibold">{legend}</legend>
      {hint && (
        <p id={hintId} className="text-sm text-muted-foreground">
          {hint}
        </p>
      )}
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {options.map((option) => (
          <label key={option} className="flex min-h-11 items-center gap-2 font-normal">
            <input
              type="checkbox"
              checked={selected.includes(option)}
              onChange={(e) =>
                onChange(
                  e.currentTarget.checked
                    ? [...selected, option]
                    : selected.filter((other) => other !== option),
                )
              }
            />
            {labels[option]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
