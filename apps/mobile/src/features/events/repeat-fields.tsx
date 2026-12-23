import {
  customRepeat,
  localDateOf,
  monthlyByOn,
  monthlyChoices,
  repeatOptions,
  useClock,
  useMessages,
  type RepeatErrors,
  type RepeatFrequency,
  type RepeatValues,
} from '@missa/app-core';
import type { Weekday } from '@missa/domain';
import { Pressable, View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { DateField } from '../../ui/date-field';
import { Panel } from '../../ui/panel';
import { SelectField } from '../../ui/select-field';
import { Body, Muted, Strong } from '../../ui/text';
import { TextField } from '../../ui/text-field';

interface RepeatFieldsProps {
  /** A data escolhida (AAAA-MM-DD): as opções saem dela. */
  readonly date: string;
  readonly timezone: string;
  readonly values: RepeatValues;
  readonly errors: RepeatErrors | undefined;
  readonly onChange: (values: RepeatValues) => void;
  /** Na mudança da repetição, "Não se repete" é o "Encerrar a repetição". */
  readonly withoutNone?: boolean;
}

const FREQUENCIES: readonly RepeatFrequency[] = ['daily', 'weekly', 'monthly', 'yearly'];
const WEEKDAYS: readonly Weekday[] = [0, 1, 2, 3, 4, 5, 6];

/** O "Repetir" do Google Agenda: as opções usuais da data e o "Personalizar…" (BR42). */
export function RepeatFields(props: RepeatFieldsProps) {
  const { date, values, onChange, withoutNone } = props;
  const t = useMessages();
  const words = t.events.recurrence;
  const options = repeatOptions(date, t).filter(({ value }) => !withoutNone || value !== 'none');
  const choose = (choice: RepeatValues['choice']) =>
    // O "Personalizar…" começa toda semana, no dia da data, como no Google Agenda.
    onChange(
      choice === 'custom' && values.choice !== 'custom'
        ? customRepeat(date)
        : { ...values, choice },
    );
  return (
    <>
      <SelectField label={words.repeat} value={values.choice} options={options} onChange={choose} />
      {options.length <= 1 && <Muted>{words.chooseDate}</Muted>}
      {values.choice === 'custom' && options.length > 1 && <CustomRepeat {...props} />}
      {values.choice !== 'none' && <Muted>{words.ownSetlists}</Muted>}
    </>
  );
}

function CustomRepeat({ date, timezone, values, errors = {}, onChange }: RepeatFieldsProps) {
  const t = useMessages();
  const words = t.events.recurrence;
  const today = localDateOf(useClock()().toISOString(), timezone);
  const interval = Number(values.interval) || 1;
  const set = (change: Partial<RepeatValues>) => onChange({ ...values, ...change });
  const toggle = (day: Weekday) =>
    set({
      weekdays: values.weekdays.includes(day)
        ? values.weekdays.filter((chosen) => chosen !== day)
        : [...values.weekdays, day],
    });
  const ends = [
    { value: 'never', label: words.never },
    { value: 'until', label: words.onDate },
    { value: 'count', label: words.afterCount },
  ] as const;
  return (
    <Panel>
      <Strong accessibilityRole="header">{words.custom}</Strong>
      <TextField
        label={words.every}
        keyboardType="number-pad"
        value={values.interval}
        error={errors.interval}
        onChangeText={(text) => set({ interval: text })}
      />
      <SelectField
        label={words.frequency}
        value={values.frequency}
        options={FREQUENCIES.map((value) => ({ value, label: words.units[value](interval) }))}
        onChange={(frequency) => set({ frequency })}
      />
      {values.frequency === 'weekly' && (
        <>
          <Strong importantForAccessibility="no">{words.onWeekdays}</Strong>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {WEEKDAYS.map((day) => (
              <Chip
                key={day}
                label={words.weekdayShort[day] ?? ''}
                accessibilityLabel={words.weekdayNames[day] ?? ''}
                checked={values.weekdays.includes(day)}
                onPress={() => toggle(day)}
              />
            ))}
          </View>
          {errors.weekdays && <FieldError>{errors.weekdays}</FieldError>}
        </>
      )}
      {values.frequency === 'monthly' && (
        <>
          <Strong importantForAccessibility="no">{words.monthlyBy}</Strong>
          {monthlyChoices(date, t).map((option) => (
            <Radio
              key={option.value}
              label={option.label}
              checked={monthlyByOn(values.monthlyBy, date) === option.value}
              onPress={() => set({ monthlyBy: option.value })}
            />
          ))}
        </>
      )}
      <Strong importantForAccessibility="no">{words.ends}</Strong>
      {ends.map((option) => (
        <Radio
          key={option.value}
          label={option.label}
          checked={values.endKind === option.value}
          onPress={() => set({ endKind: option.value })}
        />
      ))}
      {values.endKind === 'until' && (
        <DateField
          label={words.untilDate}
          today={today}
          minDate={date || undefined}
          value={values.until}
          error={errors.until}
          onChange={(until) => set({ until })}
        />
      )}
      {values.endKind === 'count' && (
        <TextField
          label={words.count}
          keyboardType="number-pad"
          value={values.count}
          error={errors.count}
          onChangeText={(count) => set({ count })}
        />
      )}
    </Panel>
  );
}

function FieldError({ children }: { children: string }) {
  const { colors } = useTheme();
  return (
    <Muted accessibilityLiveRegion="polite" style={{ color: colors.destructive }}>
      {children}
    </Muted>
  );
}

/** Um dia da semana: o leitor de tela lê o nome inteiro; a tela, a abreviação. */
function Chip(props: {
  label: string;
  accessibilityLabel: string;
  checked: boolean;
  onPress: () => void;
}) {
  const { colors, radius, touchTarget, spacing } = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={props.accessibilityLabel}
      accessibilityState={{ checked: props.checked }}
      onPress={props.onPress}
      style={{
        minWidth: touchTarget,
        minHeight: touchTarget,
        paddingHorizontal: spacing[2],
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: radius.full,
        borderWidth: 1,
        borderColor: props.checked ? colors.primary : colors.border,
        backgroundColor: props.checked ? colors.primary : colors.card,
      }}
    >
      <Strong
        importantForAccessibility="no"
        style={{ color: props.checked ? colors.primaryForeground : colors.foreground }}
      >
        {props.label}
      </Strong>
    </Pressable>
  );
}

function Radio(props: { label: string; checked: boolean; onPress: () => void }) {
  const { colors, touchTarget, spacing } = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={props.label}
      accessibilityState={{ checked: props.checked }}
      onPress={props.onPress}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing[3],
        minHeight: touchTarget,
      }}
    >
      <View
        style={{
          width: 20,
          height: 20,
          borderRadius: 10,
          borderWidth: 2,
          borderColor: props.checked ? colors.primary : colors.mutedForeground,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {props.checked && (
          <View
            style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary }}
          />
        )}
      </View>
      <Body importantForAccessibility="no">{props.label}</Body>
    </Pressable>
  );
}
