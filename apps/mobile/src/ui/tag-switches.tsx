import { SwitchRow } from './switch-row';

interface TagSwitchesProps<Tag extends string> {
  readonly options: readonly Tag[];
  readonly labels: Readonly<Record<Tag, string>>;
  readonly selected: readonly Tag[];
  readonly onChange: (selected: Tag[]) => void;
}

/** Marcação de vários itens de uma lista fixa, como momentos e tempos. */
export function TagSwitches<Tag extends string>(props: TagSwitchesProps<Tag>) {
  const { options, labels, selected, onChange } = props;
  return options.map((option) => (
    <SwitchRow
      key={option}
      label={labels[option]}
      value={selected.includes(option)}
      onChange={(on) =>
        onChange(on ? [...selected, option] : selected.filter((other) => other !== option))
      }
    />
  ));
}
