import { Ellipsis, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable } from 'react-native';
import { useTheme } from '../theme/theme';
import { BottomSheet } from './bottom-sheet';
import { Button, type ButtonIcon, type ButtonVariant } from './button';
import { Body } from './text';

export interface SheetAction {
  /** O texto na folha. */
  readonly label: string;
  /** O nome para o leitor de tela, quando precisa dizer de quê ("Remover Envio"). */
  readonly accessibilityLabel?: string;
  readonly icon: ButtonIcon;
  /** Ações que não se desfazem, como cancelar. */
  readonly danger?: boolean;
  readonly disabled?: boolean;
  readonly onSelect: () => void;
}

interface ActionSheetButtonProps {
  /** O nome do botão para o leitor de tela e o título da folha. */
  readonly label: string;
  readonly actions: readonly SheetAction[];
  /** Texto à vista no botão; sem ele, só o ícone. */
  readonly shortLabel?: string;
  readonly icon?: LucideIcon;
  readonly variant?: ButtonVariant;
  readonly disabled?: boolean;
}

/**
 * Botão que abre uma folha inferior com ações. O leitor de tela diz se a folha está aberta;
 * escolher uma ação fecha a folha antes de a executar.
 */
export function ActionSheetButton(props: ActionSheetButtonProps) {
  const { label, actions, shortLabel, icon = Ellipsis, variant = 'outline', disabled } = props;
  const { colors, spacing, radius, touchTarget } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        label={shortLabel ?? label}
        accessibilityLabel={label}
        icon={icon}
        iconOnly={!shortLabel}
        variant={variant}
        disabled={disabled}
        expanded={open}
        onPress={() => setOpen(true)}
      />
      {open && (
        <BottomSheet title={label} onClose={() => setOpen(false)} testID="action-sheet">
          {actions.map((action) => {
            const { label: text, icon: Icon, danger = false, disabled: off = false } = action;
            const color = off
              ? colors.mutedForeground
              : danger
                ? colors.destructive
                : colors.foreground;
            return (
              <Pressable
                key={text}
                accessibilityRole="button"
                accessibilityLabel={action.accessibilityLabel ?? text}
                accessibilityState={{ disabled: off }}
                disabled={off}
                onPress={() => {
                  setOpen(false);
                  action.onSelect();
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
                <Icon size={20} strokeWidth={1.75} color={off || danger ? color : colors.primary} />
                <Body style={{ color }}>{text}</Body>
              </Pressable>
            );
          })}
        </BottomSheet>
      )}
    </>
  );
}
