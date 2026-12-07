import { Check } from 'lucide-react-native';
import { Pressable } from 'react-native';
import { useTheme } from '../theme/theme';
import { BottomSheet } from './bottom-sheet';
import { Body } from './text';

export interface Option<Value extends string> {
  readonly value: Value;
  readonly label: string;
}

interface OptionSheetProps<Value extends string> {
  readonly title: string;
  readonly visible: boolean;
  readonly value: Value;
  readonly options: readonly Option<Value>[];
  readonly onSelect: (value: Value) => void;
  readonly onClose: () => void;
}

/** Folha inferior com uma lista de opções exclusivas. */
export function OptionSheet<Value extends string>(props: OptionSheetProps<Value>) {
  const { colors, spacing, radius, touchTarget } = useTheme();
  if (!props.visible) return null;
  return (
    <BottomSheet title={props.title} onClose={props.onClose} maxHeight="75%" testID="option-sheet">
      {props.options.map((option) => {
        const selected = option.value === props.value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            onPress={() => {
              props.onSelect(option.value);
              props.onClose();
            }}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              minHeight: touchTarget,
              paddingHorizontal: spacing[2],
              borderRadius: radius.md,
              backgroundColor: selected ? colors.secondary : 'transparent',
            }}
          >
            <Body>{option.label}</Body>
            {selected && <Check size={20} strokeWidth={1.75} color={colors.primary} />}
          </Pressable>
        );
      })}
    </BottomSheet>
  );
}
