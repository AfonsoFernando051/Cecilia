import { useMessages } from '@missa/app-core';
import { Clock } from 'lucide-react-native';
import { useState, type Ref } from 'react';
import { Pressable, Text, View, type ViewInstance } from 'react-native';
import { fonts, useTheme } from '../theme/theme';
import { BottomSheet } from './bottom-sheet';
import { Button } from './button';
import { FieldButton } from './field-button';
import { rowsOf } from './rows-of';
import { Strong } from './text';

const COLUMNS = 6;
const MINUTE_STEP = 5;

const twoDigits = (value: number) => String(value).padStart(2, '0');
const HOURS = Array.from({ length: 24 }, (_, hour) => twoDigits(hour));
const STEPS = Array.from({ length: 60 / MINUTE_STEP }, (_, step) => twoDigits(step * MINUTE_STEP));

/** Os passos de cinco minutos e, se for outro, o minuto que o horário já tem. */
/** Ponto de partida de um horário ainda não escolhido. */
const NOON = '12:00';

const minutesFor = (current: string) =>
  STEPS.includes(current) ? STEPS : [...STEPS, current].sort();

interface TimeFieldProps {
  readonly label: string;
  /** O grupo do campo, quando o rótulo se repete na tela. */
  readonly group?: string | undefined;
  /** HH:MM; vazio quando ainda não escolhido. */
  readonly value: string;
  readonly onChange: (time: string) => void;
  readonly error?: string | null | undefined;
  readonly ref?: Ref<ViewInstance>;
}

export function TimeField({ label, group, value, onChange, error, ref }: TimeFieldProps) {
  const t = useMessages();
  const [open, setOpen] = useState(false);
  return (
    <>
      <FieldButton
        ref={ref}
        label={label}
        group={group}
        value={value || t.pickers.chooseTime}
        icon={Clock}
        error={error}
        onPress={() => setOpen(true)}
      />
      {open && (
        <TimeSheet
          label={label}
          value={value}
          onClose={() => setOpen(false)}
          onConfirm={(time) => {
            onChange(time);
            setOpen(false);
          }}
        />
      )}
    </>
  );
}

function TimeSheet(props: {
  label: string;
  value: string;
  onClose: () => void;
  onConfirm: (time: string) => void;
}) {
  const t = useMessages();
  const { spacing } = useTheme();
  const [current = '00', currentMinute = '00'] = (props.value || NOON).split(':');
  const [hour, setHour] = useState(current);
  const [minute, setMinute] = useState(currentMinute);
  return (
    <BottomSheet title={props.label} onClose={props.onClose}>
      <View style={{ gap: spacing[2] }}>
        <Strong>{t.pickers.hour}</Strong>
        <Choices
          options={HOURS}
          selected={hour}
          describe={t.pickers.hourOption}
          onSelect={setHour}
        />
        <Strong>{t.pickers.minutes}</Strong>
        <Choices
          options={minutesFor(currentMinute)}
          selected={minute}
          describe={t.pickers.minuteOption}
          onSelect={setMinute}
        />
        <Button
          label={t.pickers.useTime(`${hour}:${minute}`)}
          onPress={() => props.onConfirm(`${hour}:${minute}`)}
        />
      </View>
    </BottomSheet>
  );
}

function Choices(props: {
  options: readonly string[];
  selected: string;
  /** Nome acessível de cada opção, como "10 horas". */
  describe: (option: string) => string;
  onSelect: (option: string) => void;
}) {
  const { colors, radius, touchTarget, fontSize } = useTheme();
  return (
    <View accessibilityRole="radiogroup">
      {rowsOf(props.options, COLUMNS).map((row, rowIndex) => (
        <View key={rowIndex} collapsable={false} style={{ flexDirection: 'row' }}>
          {Array.from({ length: COLUMNS }, (_, column) => {
            const option = row[column];
            if (option === undefined) return <View key={column} style={{ flex: 1 }} />;
            const checked = option === props.selected;
            return (
              <Pressable
                key={option}
                accessibilityRole="radio"
                accessibilityLabel={props.describe(option)}
                accessibilityState={{ checked }}
                onPress={() => props.onSelect(option)}
                style={{
                  flex: 1,
                  minHeight: touchTarget,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: radius.md,
                  backgroundColor: checked ? colors.primary : 'transparent',
                }}
              >
                <Text
                  style={{
                    color: checked ? colors.primaryForeground : colors.foreground,
                    fontFamily: checked ? fonts.monoBold : fonts.mono,
                    fontSize: fontSize.md,
                  }}
                >
                  {option}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}
