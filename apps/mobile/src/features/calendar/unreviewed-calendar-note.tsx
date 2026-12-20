import { useMessages } from '@missa/app-core';
import { Info } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { Muted } from '../../ui/text';

/**
 * O aviso do calendário calculado em uma linha; o porquê aparece ao tocar. Antes o texto inteiro
 * se repetia no evento e no Calendário.
 */
export function UnreviewedCalendarNote() {
  const t = useMessages().unreviewedCalendar;
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <View style={{ gap: 4 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${t.summary}. ${t.more}`}
        onPress={() => setOpen((value) => !value)}
        style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6 }}
      >
        <Info size={16} strokeWidth={1.75} color={colors.mutedForeground} />
        <Muted style={{ flexShrink: 1 }}>
          {t.summary} · <Muted style={{ color: colors.primary }}>{t.more}</Muted>
        </Muted>
      </Pressable>
      {open && <Muted>{t.detail}</Muted>}
    </View>
  );
}
