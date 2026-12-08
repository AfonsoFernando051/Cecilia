import { useMessages } from '@missa/app-core';
import { formatKey, listKeys, parseKey, transposeKey } from '@missa/chords';
import { Minus, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { fonts, useTheme } from '../theme/theme';
import { Button } from './button';
import { OptionSheet } from './option-sheet';

interface KeyStepperProps {
  readonly label: string;
  readonly value: string;
  readonly originalKey: string;
  readonly onChange: (key: string) => void;
}

/** Controle − tom + do design; tocar no tom abre a lista completa. */
export function KeyStepper({ label, value, originalKey, onChange }: KeyStepperProps) {
  const t = useMessages();
  const { colors, spacing, radius, touchTarget, fontSize } = useTheme();
  const [open, setOpen] = useState(false);
  const current = parseKey(value);
  const changed = value !== originalKey;
  const options = listKeys(current?.mode ?? 'major').map((key) => {
    const name = formatKey(key);
    return { value: name, label: name };
  });
  const step = (semitones: number) =>
    current && onChange(formatKey(transposeKey(current, semitones)));
  const description = changed ? t.keys.changedFrom(value, originalKey) : value;

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'flex-start',
        gap: spacing[1],
        borderRadius: radius.xl,
        backgroundColor: colors.muted,
      }}
    >
      <Button label={t.keys.lower} variant="ghost" icon={Minus} iconOnly onPress={() => step(-1)} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t.keys.chooseAnother(label, description)}
        onPress={() => setOpen(true)}
        style={{
          minWidth: touchTarget + spacing[2],
          minHeight: touchTarget - spacing[2],
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: radius.md,
          backgroundColor: changed ? colors.keyChanged : 'transparent',
        }}
      >
        <Text
          style={{
            color: changed ? colors.keyChangedForeground : colors.foreground,
            fontFamily: fonts.monoBold,
            fontSize: fontSize.md,
          }}
        >
          {value}
        </Text>
      </Pressable>
      <Button label={t.keys.raise} variant="ghost" icon={Plus} iconOnly onPress={() => step(1)} />
      <OptionSheet
        title={label}
        visible={open}
        value={value}
        options={options}
        onSelect={onChange}
        onClose={() => setOpen(false)}
      />
    </View>
  );
}
