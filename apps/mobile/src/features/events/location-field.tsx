import { useLocationSuggestions, useMessages } from '@missa/app-core';
import { useState, type Ref } from 'react';
import { View, type TextInputInstance } from 'react-native';
import { useTheme } from '../../theme/theme';
import { Button } from '../../ui/button';
import { Muted } from '../../ui/text';
import { TextField } from '../../ui/text-field';

interface LocationFieldProps {
  readonly ministryId: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly error?: string | null | undefined;
  readonly ref?: Ref<TextInputInstance>;
}

/**
 * Campo "Local" com os locais já usados pelo ministério. O texto digitado vale mesmo
 * sem escolher uma sugestão.
 */
export function LocationField({ ministryId, value, onChange, error, ref }: LocationFieldProps) {
  const t = useMessages();
  const { spacing } = useTheme();
  const [open, setOpen] = useState(false);
  const { suggestions, announcement, failed } = useLocationSuggestions({
    ministryId,
    text: value,
    enabled: open,
  });

  return (
    <View style={{ gap: spacing[2] }}>
      <TextField
        ref={ref}
        label={t.events.location}
        value={value}
        hint={t.events.locationHint}
        error={error}
        autoCorrect={false}
        onChangeText={(text) => {
          onChange(text);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        // A rolagem da tela trata o toque nas sugestões sem tirar o foco do campo.
        onBlur={() => setOpen(false)}
      />
      {announcement !== '' && <Muted accessibilityLiveRegion="polite">{announcement}</Muted>}
      {suggestions.map((location) => (
        <Button
          key={location.id}
          variant="outline"
          label={location.name}
          accessibilityLabel={t.events.useLocation(location.name)}
          onPress={() => {
            onChange(location.name);
            setOpen(false);
          }}
        />
      ))}
      {failed && <Muted>{t.events.locationsUnavailable}</Muted>}
    </View>
  );
}
