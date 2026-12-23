import {
  formatNumericDate,
  formatDayAndMonth,
  monthGrid,
  monthLabel,
  shiftMonth,
  type YearMonth,
  useMessages,
} from '@missa/app-core';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useState, type Ref } from 'react';
import { Pressable, Text, View, type ViewInstance } from 'react-native';
import { fonts, useTheme } from '../theme/theme';
import { BottomSheet } from './bottom-sheet';
import { Button } from './button';
import { FieldButton } from './field-button';
import { rowsOf } from './rows-of';
import { Heading, Muted } from './text';

const DAYS_IN_WEEK = 7;

const monthOf = (date: string): YearMonth => ({
  year: Number(date.slice(0, 4)),
  month: Number(date.slice(5, 7)),
});

interface DateFieldProps {
  readonly label: string;
  /** O grupo do campo, quando o rótulo se repete na tela. */
  readonly group?: string | undefined;
  /** AAAA-MM-DD; vazio quando ainda não escolhida. */
  readonly value: string;
  readonly onChange: (date: string) => void;
  /** AAAA-MM-DD de hoje: marcado no calendário e usado como ponto de partida. */
  readonly today: string;
  /** Dias anteriores não podem ser escolhidos. */
  readonly minDate?: string;
  readonly error?: string | null | undefined;
  readonly ref?: Ref<ViewInstance>;
}

export function DateField(props: DateFieldProps) {
  const t = useMessages();
  const { label, value, minDate, today } = props;
  /** Mês à mostra; `null` com o calendário fechado. */
  const [month, setMonth] = useState<YearMonth | null>(null);

  return (
    <>
      <FieldButton
        ref={props.ref}
        label={label}
        group={props.group}
        value={formatNumericDate(value, t) || t.pickers.chooseDate}
        icon={CalendarDays}
        error={props.error}
        onPress={() => setMonth(monthOf(value || minDate || today))}
      />
      {month && (
        <BottomSheet title={label} onClose={() => setMonth(null)}>
          <MonthHeader month={month} onChange={setMonth} />
          <MonthDays
            month={month}
            value={value}
            today={today}
            minDate={minDate}
            onSelect={(date) => {
              props.onChange(date);
              setMonth(null);
            }}
          />
        </BottomSheet>
      )}
    </>
  );
}

function MonthHeader({
  month,
  onChange,
}: {
  month: YearMonth;
  onChange: (month: YearMonth) => void;
}) {
  const t = useMessages();
  const { spacing } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[3] }}>
      <Button
        label={t.pickers.previousMonth}
        variant="outline"
        icon={ChevronLeft}
        iconOnly
        onPress={() => onChange(shiftMonth(month, -1))}
      />
      <Heading style={{ flex: 1, textAlign: 'center' }}>{monthLabel(month, t)}</Heading>
      <Button
        label={t.pickers.nextMonth}
        variant="outline"
        icon={ChevronRight}
        iconOnly
        onPress={() => onChange(shiftMonth(month, 1))}
      />
    </View>
  );
}

function MonthDays(props: {
  month: YearMonth;
  value: string;
  today: string;
  minDate: string | undefined;
  onSelect: (date: string) => void;
}) {
  const t = useMessages();
  const { spacing } = useTheme();
  return (
    <View style={{ paddingTop: spacing[2] }}>
      <View style={{ flexDirection: 'row' }} importantForAccessibility="no-hide-descendants">
        {Object.values(t.pickers.weekdayInitials).map((weekday, index) => (
          <Muted key={index} style={{ flex: 1, textAlign: 'center' }}>
            {weekday}
          </Muted>
        ))}
      </View>
      {rowsOf(monthGrid(props.month), DAYS_IN_WEEK).map((week, row) => (
        // `collapsable={false}`: sem a linha na hierarquia nativa, o leitor de tela embaralha os dias.
        <View key={row} collapsable={false} style={{ flexDirection: 'row' }}>
          {week.map((date, index) =>
            date === null ? (
              <View key={`empty-${index}`} style={{ flex: 1 }} />
            ) : (
              <Day
                key={date}
                date={date}
                selected={date === props.value}
                isToday={date === props.today}
                disabled={props.minDate !== undefined && date < props.minDate}
                onSelect={() => props.onSelect(date)}
              />
            ),
          )}
        </View>
      ))}
    </View>
  );
}

function Day(props: {
  date: string;
  selected: boolean;
  isToday: boolean;
  disabled: boolean;
  onSelect: () => void;
}) {
  const t = useMessages();
  const { colors, radius, touchTarget, fontSize } = useTheme();
  const color = props.selected
    ? colors.primaryForeground
    : props.disabled
      ? colors.mutedForeground
      : colors.foreground;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t.pickers.dayOfYear(
        formatDayAndMonth(props.date, t),
        props.date.slice(0, 4),
      )}
      accessibilityState={{ selected: props.selected, disabled: props.disabled }}
      disabled={props.disabled}
      onPress={props.onSelect}
      style={{
        flex: 1,
        minHeight: touchTarget,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: radius.md,
        borderWidth: props.isToday ? 2 : 0,
        borderColor: colors.ring,
        backgroundColor: props.selected ? colors.primary : 'transparent',
        opacity: props.disabled ? 0.45 : 1,
      }}
    >
      <Text
        style={{
          color,
          fontFamily: props.selected ? fonts.bold : fonts.regular,
          fontSize: fontSize.md,
        }}
      >
        {Number(props.date.slice(-2))}
      </Text>
    </Pressable>
  );
}
