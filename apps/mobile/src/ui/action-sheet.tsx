import { Ellipsis, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable } from 'react-native';
import { useTheme } from '../theme/theme';
import { BottomSheet } from './bottom-sheet';
import { Button, type ButtonVariant } from './button';
import { Body } from './text';

export interface SheetAction {
  readonly label: string;
  readonly icon: LucideIcon;
  /** Ações que não se desfazem, como cancelar. */
  readonly danger?: boolean;
  readonly onSelect: () => void;
}

interface ActionSheetButtonProps {
  /** O nome do botão e o título da folha. */
  readonly label: string;
  readonly actions: readonly SheetAction[];
  readonly variant?: ButtonVariant;
}

/**
 * Reticências que abrem uma folha inferior com as ações menos usadas. O leitor de tela diz se a
 * folha está aberta; escolher uma ação fecha a folha antes de a executar.
 */
export function ActionSheetButton({ label, actions, variant = 'outline' }: ActionSheetButtonProps) {
  const { colors, spacing, radius, touchTarget } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        label={label}
        icon={Ellipsis}
        iconOnly
        variant={variant}
        expanded={open}
        onPress={() => setOpen(true)}
      />
      {open && (
        <BottomSheet title={label} onClose={() => setOpen(false)} testID="action-sheet">
          {actions.map(({ label: action, icon: Icon, danger, onSelect }) => {
            const color = danger ? colors.destructive : colors.foreground;
            return (
              <Pressable
                key={action}
                accessibilityRole="button"
                accessibilityLabel={action}
                onPress={() => {
                  setOpen(false);
                  onSelect();
                }}
                style={({ pressed }) => ({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: spacing[3],
                  minHeight: touchTarget,
                  paddingHorizontal: spacing[2],
                  borderRadius: radius.md,
                  backgroundColor: pressed ? colors.accent : 'transparent',
                })}
              >
                <Icon size={20} strokeWidth={1.75} color={danger ? color : colors.primary} />
                <Body style={{ color }}>{action}</Body>
              </Pressable>
            );
          })}
        </BottomSheet>
      )}
    </>
  );
}
