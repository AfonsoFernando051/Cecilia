import { ChevronDown } from 'lucide-react-native';
import { useState, type Ref } from 'react';
import type { ViewInstance } from 'react-native';
import { FieldButton } from './field-button';
import { OptionSheet, type Option } from './option-sheet';

interface SelectFieldProps<Value extends string> {
  readonly label: string;
  readonly value: Value;
  readonly options: readonly Option<Value>[];
  readonly onChange: (value: Value) => void;
  /** Para levar o leitor de tela de volta ao campo. */
  readonly ref?: Ref<ViewInstance>;
}

export function SelectField<Value extends string>(props: SelectFieldProps<Value>) {
  const { label, value, options, onChange } = props;
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value)?.label ?? '—';

  return (
    <>
      <FieldButton
        ref={props.ref}
        label={label}
        value={selected}
        icon={ChevronDown}
        onPress={() => setOpen(true)}
      />
      <OptionSheet
        title={label}
        visible={open}
        value={value}
        options={options}
        onSelect={onChange}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
