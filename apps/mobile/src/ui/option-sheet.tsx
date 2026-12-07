import { Check } from 'lucide-react-native';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/theme';
import { Button } from './button';
import { Body, Heading } from './text';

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
  const insets = useSafeAreaInsets();
  if (!props.visible) return null;
  return (
    <Modal transparent animationType="slide" onRequestClose={props.onClose}>
      <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.5)' }}>
        <View
          testID="option-sheet"
          accessibilityViewIsModal
          style={{
            maxHeight: '75%',
            gap: spacing[3],
            padding: spacing[4],
            // A folha vai até a borda da tela, por baixo dos botões de navegação do sistema.
            paddingBottom: spacing[4] + insets.bottom,
            backgroundColor: colors.card,
            borderTopLeftRadius: radius.xl,
            borderTopRightRadius: radius.xl,
          }}
        >
          <Heading>{props.title}</Heading>
          <ScrollView>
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
          </ScrollView>
          <Button label="Fechar" variant="outline" onPress={props.onClose} />
        </View>
      </View>
    </Modal>
  );
}
