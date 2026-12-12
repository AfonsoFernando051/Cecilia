import { useMessages } from '@missa/app-core';
import { noteName, noteOfMidi, TUNINGS, type TuningId } from '@missa/chords';
import { Pin } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';
import { fonts, useTheme } from '../../theme/theme';
import { Muted, Strong } from '../../ui/text';

interface TunerStringsProps {
  readonly tuning: TuningId;
  /** A corda que o afinador está medindo agora, pela posição na afinação. */
  readonly target: number | null;
  /** A corda fixada pela pessoa; `null` reconhece sozinho. */
  readonly locked: number | null;
  readonly onToggle: (string: number) => void;
}

/** Alvo maior que o mínimo de 44 pt: a pessoa toca com o instrumento no colo. */
const STRING_WIDTH = 1.5;

/** As cordas soltas do instrumento: tocar numa fixa a medição nela; tocar de novo solta. */
export function TunerStrings({ tuning, target, locked, onToggle }: TunerStringsProps) {
  const t = useMessages();
  const { colors, spacing, radius, fontSize, touchTarget } = useTheme();
  return (
    <View style={{ gap: spacing[2] }}>
      <Strong accessibilityRole="header">{t.tuner.strings}</Strong>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] }}>
        {TUNINGS[tuning].strings.map((midi, string) => {
          const { pitchClass, octave } = noteOfMidi(midi);
          const name = noteName(midi);
          const isLocked = locked === string;
          const isTarget = target === string;
          return (
            <Pressable
              key={string}
              // Fixar é ligar e desligar: o leitor de tela diz "ativado" ou "desativado".
              accessibilityRole="togglebutton"
              accessibilityLabel={t.tuner.stringName(name, t.tuner.spokenNote(pitchClass, octave))}
              accessibilityHint={t.tuner.stringsHint}
              accessibilityState={{ checked: isLocked, selected: isTarget }}
              onPress={() => onToggle(string)}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: spacing[1],
                minWidth: touchTarget * STRING_WIDTH,
                minHeight: touchTarget,
                paddingHorizontal: spacing[3],
                // A corda medida ganha borda grossa; a fixada, fundo e alfinete: não só cor.
                borderWidth: isTarget ? 3 : 1,
                borderColor: isTarget || isLocked ? colors.primary : colors.input,
                borderRadius: radius.lg,
                backgroundColor: isLocked ? colors.secondary : colors.card,
              }}
            >
              {isLocked && (
                <Pin
                  testID="tuner-string-locked"
                  size={16}
                  strokeWidth={2}
                  color={colors.secondaryForeground}
                />
              )}
              <Text
                style={{
                  color: isLocked ? colors.secondaryForeground : colors.foreground,
                  fontFamily: fonts.monoBold,
                  fontSize: fontSize.lg,
                }}
              >
                {name}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Muted>{t.tuner.stringsHint}</Muted>
    </View>
  );
}
