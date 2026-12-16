import type { LucideIcon } from 'lucide-react-native';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { fonts, useTheme } from '../../theme/theme';
import { Strong } from '../../ui/text';

export interface FilterOption<Value extends string> {
  readonly value: Value;
  readonly label: string;
  /** Só as categorias têm ícone, o mesmo dos cartões da descoberta. */
  readonly icon?: LucideIcon;
  /** Resenha/Fraternidade fica em tom neutro, por ser de fora da liturgia. */
  readonly neutral?: boolean;
}

interface FilterGroupProps<Value extends string> {
  readonly label: string;
  readonly options: readonly FilterOption<Value>[];
  /** O valor escolhido, ou `''` quando nenhum. */
  readonly selected: Value | '';
  /** Escolher o marcado de novo o desmarca. */
  readonly onSelect: (value: Value | '') => void;
  readonly testID?: string;
}

/**
 * Os filtros dos resultados como botões, e não como lista de opções, numa fileira que rola de
 * lado até as bordas da tela. Ligar e desligar: o leitor de tela diz "ativado" ou "desativado".
 */
export function FilterGroup<Value extends string>({
  label,
  options,
  selected,
  onSelect,
  testID,
}: FilterGroupProps<Value>) {
  const { colors, spacing, radius, fontSize, touchTarget } = useTheme();
  return (
    <View style={{ gap: spacing[2] }}>
      <Strong style={{ fontSize: fontSize.sm }}>{label}</Strong>
      <ScrollView
        horizontal
        testID={testID}
        showsHorizontalScrollIndicator={false}
        style={{ marginHorizontal: -spacing[4] }}
        contentContainerStyle={{ gap: spacing[2], paddingHorizontal: spacing[4] }}
      >
        {options.map(({ value, label: name, icon: Icon, neutral }) => {
          const active = value === selected;
          const tile = active
            ? { background: colors.primaryForeground, foreground: colors.primary }
            : neutral
              ? { background: colors.muted, foreground: colors.foreground }
              : { background: colors.secondary, foreground: colors.secondaryForeground };
          return (
            <Pressable
              key={value}
              accessibilityRole="togglebutton"
              accessibilityLabel={name}
              accessibilityState={{ checked: active }}
              onPress={() => onSelect(active ? '' : value)}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: spacing[2],
                minHeight: touchTarget,
                paddingLeft: Icon ? spacing[2] : spacing[4],
                paddingRight: Icon ? spacing[3] + 2 : spacing[4],
                borderWidth: 1,
                borderColor: active ? colors.primary : colors.border,
                borderRadius: radius.xl,
                backgroundColor: active ? colors.primary : pressed ? colors.accent : colors.card,
              })}
            >
              {Icon && (
                <View
                  style={{
                    width: 28,
                    height: 28,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: radius.md,
                    backgroundColor: tile.background,
                  }}
                >
                  <Icon size={18} strokeWidth={1.75} color={tile.foreground} />
                </View>
              )}
              <Text
                style={{
                  color: active ? colors.primaryForeground : colors.foreground,
                  fontFamily: fonts.bold,
                  fontSize: fontSize.sm,
                }}
              >
                {name}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}
