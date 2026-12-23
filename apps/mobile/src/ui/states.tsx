import { useErrorDescription, useMessages } from '@missa/app-core';
import type { ReactNode } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useTheme } from '../theme/theme';
import { Button } from './button';
import { Body, Heading, Muted, Strong } from './text';

export function LoadingState({ label }: { label?: string }) {
  const t = useMessages();
  const { colors, spacing } = useTheme();
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label ?? t.common.loading}
      style={{ padding: spacing[6], alignItems: 'center' }}
    >
      <ActivityIndicator color={colors.primary} />
    </View>
  );
}

export function EmptyState({
  title,
  message,
  action,
}: {
  title: string;
  message?: string;
  action?: ReactNode;
}) {
  const { spacing } = useTheme();
  return (
    <View style={{ gap: spacing[2], paddingVertical: spacing[6] }}>
      <Heading>{title}</Heading>
      {message && <Muted>{message}</Muted>}
      {action}
    </View>
  );
}

/** `children` é anunciado junto com o erro: o que a pessoa precisa saber sobre a falha. */
export function ErrorState({
  error,
  onRetry,
  children,
}: {
  error: unknown;
  onRetry?: () => void;
  children?: ReactNode;
}) {
  const { colors, spacing, radius } = useTheme();
  const t = useMessages();
  const { kind, title, message } = useErrorDescription(error);
  return (
    <View
      accessibilityRole="alert"
      style={{
        gap: spacing[2],
        padding: spacing[3],
        borderLeftWidth: 3,
        borderLeftColor: kind === 'forbidden' ? colors.warning : colors.destructive,
        borderRadius: radius.lg,
        backgroundColor: colors.card,
      }}
    >
      <Strong>{title}</Strong>
      <Body>{message}</Body>
      {children}
      {onRetry && kind !== 'forbidden' && (
        <Button label={t.common.tryAgain} variant="outline" onPress={onRetry} />
      )}
    </View>
  );
}

export function StatusMessage({ children }: { children: string }) {
  const { colors } = useTheme();
  return (
    <Strong accessibilityLiveRegion="polite" style={{ color: colors.success }}>
      {children}
    </Strong>
  );
}

/** Falha de uma ação, anunciada por leitores de tela. */
export function AlertMessage({ children }: { children: string }) {
  const { colors } = useTheme();
  return (
    <Strong accessibilityRole="alert" style={{ color: colors.destructive }}>
      {children}
    </Strong>
  );
}
