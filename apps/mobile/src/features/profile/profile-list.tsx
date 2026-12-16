import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import { Children, isValidElement, type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { fonts, useTheme } from '../../theme/theme';
import { Muted, Strong } from '../../ui/text';

/** As listas do Perfil: um painel com filetes entre as linhas. */
export function ProfileList({ children }: { readonly children: ReactNode }) {
  const { colors, radius } = useTheme();
  return (
    <View
      style={{
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radius.xxl,
        backgroundColor: colors.card,
      }}
    >
      {Children.toArray(children).map((row, index) => (
        <View
          key={isValidElement(row) ? row.key : index}
          style={index > 0 ? { borderTopWidth: 1, borderTopColor: colors.border } : undefined}
        >
          {row}
        </View>
      ))}
    </View>
  );
}

/** Ícone num quadro com a cor clara da paleta, no começo das linhas do Perfil. É desenho. */
export function IconTile({ children }: { readonly children: ReactNode }) {
  const { colors, radius } = useTheme();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: 36,
        height: 36,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: radius.lg,
        backgroundColor: colors.secondary,
      }}
    >
      {children}
    </View>
  );
}

/** Um selo curto na cor clara da paleta, como "Em uso". */
export function Pill({ label }: { readonly label: string }) {
  const { colors, radius } = useTheme();
  return (
    <Text
      style={{
        paddingHorizontal: 10,
        paddingVertical: 4,
        overflow: 'hidden',
        borderRadius: radius.full,
        backgroundColor: colors.secondary,
        color: colors.secondaryForeground,
        fontFamily: fonts.bold,
        fontSize: 12,
      }}
    >
      {label}
    </Text>
  );
}

interface LinkRowProps {
  readonly icon: LucideIcon;
  readonly title: string;
  readonly detail?: string;
  readonly badge?: string;
  /** O que o toque faz, além de abrir a tela. */
  readonly hint?: string;
  readonly onPress: () => void;
}

/** Linha de uma lista do Perfil que leva a outra tela. */
export function LinkRow({ icon: Icon, title, detail, badge, hint, onPress }: LinkRowProps) {
  const { colors, spacing, touchTarget } = useTheme();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={[title, detail, badge].filter(Boolean).join(', ')}
      accessibilityHint={hint}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing[3],
        minHeight: touchTarget + 12,
        paddingHorizontal: 14,
        paddingVertical: 10,
        backgroundColor: pressed ? colors.accent : 'transparent',
      })}
    >
      <IconTile>
        <Icon size={20} strokeWidth={1.75} color={colors.secondaryForeground} />
      </IconTile>
      <View style={{ flex: 1, gap: 1 }}>
        <Strong style={{ fontSize: 15, lineHeight: 20 }}>{title}</Strong>
        {detail && <Muted style={{ fontSize: 13, lineHeight: 18 }}>{detail}</Muted>}
      </View>
      {badge && <Pill label={badge} />}
      <ChevronRight size={20} strokeWidth={1.75} color={colors.mutedForeground} />
    </Pressable>
  );
}
