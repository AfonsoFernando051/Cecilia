import { Text, View } from 'react-native';
import { fonts, useTheme } from '../theme/theme';

export type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'mock';

export function Badge({ label, tone = 'neutral' }: { label: string; tone?: BadgeTone }) {
  const { colors, spacing, radius, fontSize } = useTheme();
  const foreground: Record<BadgeTone, string> = {
    neutral: colors.mutedForeground,
    success: colors.success,
    warning: colors.keyChangedForeground,
    danger: colors.destructive,
    mock: colors.mutedForeground,
  };
  return (
    <View
      style={{
        alignSelf: 'flex-start',
        paddingHorizontal: spacing[2],
        paddingVertical: 2,
        borderWidth: 1,
        borderStyle: tone === 'mock' ? 'dashed' : 'solid',
        borderColor: tone === 'warning' ? colors.keyChanged : foreground[tone],
        borderRadius: radius.full,
        backgroundColor: tone === 'warning' ? colors.keyChanged : 'transparent',
      }}
    >
      <Text style={{ color: foreground[tone], fontFamily: fonts.bold, fontSize: fontSize.xs }}>
        {label}
      </Text>
    </View>
  );
}
