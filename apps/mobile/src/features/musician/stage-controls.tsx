import { useMessages, usePreferences } from '@missa/app-core';
import { AArrowDown, AArrowUp, Moon, Sun } from 'lucide-react-native';
import { View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { Button } from '../../ui/button';
import { Body } from '../../ui/text';
import { ThemedSwitch } from '../../ui/themed-switch';

/** Controles de leitura que o modo músico do repertório e o da Biblioteca têm em comum. */
export function LabelledSwitch(props: {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  const { spacing } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[2] }}>
      <ThemedSwitch
        accessibilityLabel={props.label}
        value={props.value}
        onValueChange={props.onChange}
      />
      <Body importantForAccessibility="no">{props.label}</Body>
    </View>
  );
}

/** Troca para o outro tema da cena; a preferência é só da leitura no palco. */
export function StageThemeButton() {
  const t = useMessages();
  const { name } = useTheme();
  const preferences = usePreferences();
  const otherTheme = name === 'dark' ? 'light' : 'dark';
  return (
    <Button
      label={otherTheme === 'light' ? t.musician.lightTheme : t.musician.darkTheme}
      variant="ghost"
      icon={otherTheme === 'light' ? Sun : Moon}
      iconOnly
      onPress={() => preferences.setStageTheme(otherTheme)}
    />
  );
}

export function FontSizeButtons() {
  const t = useMessages();
  const preferences = usePreferences();
  return (
    <>
      <Button
        label={t.musician.smallerFont}
        variant="outline"
        icon={AArrowDown}
        iconOnly
        onPress={() => preferences.changeFontSize(-1)}
      />
      <Button
        label={t.musician.largerFont}
        variant="outline"
        icon={AArrowUp}
        iconOnly
        onPress={() => preferences.changeFontSize(1)}
      />
    </>
  );
}
