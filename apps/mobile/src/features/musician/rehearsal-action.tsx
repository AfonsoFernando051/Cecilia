import { MEDIA_NEEDS_NETWORK, useRehearsalReference } from '@missa/app-core';
import { ExternalLink } from 'lucide-react-native';
import { View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { Button } from '../../ui/button';
import { Muted } from '../../ui/text';

/** Só no Modo ensaio e quando o item tem um link aceito (BR19). */
export function RehearsalAction({ referenceUrl }: { referenceUrl: string | null | undefined }) {
  const { colors, spacing } = useTheme();
  const reference = useRehearsalReference(referenceUrl);
  if (!reference) return null;
  return (
    <View style={{ gap: spacing[1] }}>
      <Button
        label={reference.label}
        variant="outline"
        icon={ExternalLink}
        disabled={reference.offline}
        onPress={() => void reference.open()}
      />
      {reference.offline && <Muted>{MEDIA_NEEDS_NETWORK}</Muted>}
      {reference.failure && (
        <Muted accessibilityLiveRegion="polite" style={{ color: colors.destructive }}>
          {reference.failure}
        </Muted>
      )}
    </View>
  );
}
