import { useId } from 'react';

interface ChoicesProps<T extends string> {
  readonly label: string;
  readonly options: readonly T[];
  readonly nameOf: (option: T) => string;
  readonly chosen: T;
  readonly onChoose: (option: T) => void;
}

/** Uma escolha entre poucas opções, com o rótulo à vista. */
export function Choices<T extends string>({
  label,
  options,
  nameOf,
  chosen,
  onChoose,
}: ChoicesProps<T>) {
  const group = useId();
  return (
    <div role="radiogroup" aria-labelledby={`${group}-label`} className="grid gap-1.5">
      <p id={`${group}-label`} className="text-left text-sm font-semibold">
        {label}
      </p>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label key={option} className="choice-chip flex-auto justify-center whitespace-nowrap">
            <input
              type="radio"
              name={group}
              className="sr-only"
              checked={chosen === option}
              onChange={() => onChoose(option)}
            />
            {nameOf(option)}
          </label>
        ))}
      </div>
    </div>
  );
}
