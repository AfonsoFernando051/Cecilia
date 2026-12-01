import { ChevronDown } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useTheme } from '../theme/theme';
import { OptionSheet, type Option } from './option-sheet';
import { Body, Strong } from './text';

interface SelectFieldProps<Value extends string> {
  readonly label: string;
  readonly value: Value;
  readonly options: readonly Option<Value>[];
  readonly onChange: (value: Value) => void;
}

export function SelectField<Value extends string>(props: SelectFieldProps<Value>) {
  const { label, value, options, onChange } = props;
  const { colors, spacing, radius, touchTarget } = useTheme();
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value)?.label ?? '—';

  return (
    <View style={{ gap: spacing[1] }}>
      <Strong importantForAccessibility="no">{label}</Strong>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${selected}`}
        onPress={() => setOpen(true)}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: spacing[2],
          minHeight: touchTarget,
          paddingHorizontal: spacing[3],
          borderWidth: 1,
          borderColor: colors.input,
          borderRadius: radius.lg,
          backgroundColor: colors.card,
        }}
      >
        <Body>{selected}</Body>
        <ChevronDown size={20} strokeWidth={1.75} color={colors.mutedForeground} />
      </Pressable>
      <OptionSheet
        title={label}
        visible={open}
        value={value}
        options={options}
        onSelect={onChange}
        onClose={() => setOpen(false)}
      />
    </View>
  );
}
