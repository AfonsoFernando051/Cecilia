import { useMessages, useNotificationPreferences } from '@missa/app-core';
import {
  SETLIST_LEAD_DAYS,
  SETLIST_REPEAT_HOURS,
  START_LEAD_MINUTES,
  type NotificationPreferences,
} from '@missa/domain';
import { View } from 'react-native';
import { Button } from '../../ui/button';
import { Panel } from '../../ui/panel';
import { SelectField } from '../../ui/select-field';
import { AlertMessage, LoadingState } from '../../ui/states';
import { SwitchRow } from '../../ui/switch-row';
import { Heading, Muted } from '../../ui/text';

/** Se cada aviso sai e quando, para a conta inteira, em "Sua conta" (BR44, ADR-044). */
export function NotificationsSection() {
  const t = useMessages();
  const text = t.notifications;
  const { preferences, unknown, retry, change, error } = useNotificationPreferences();
  return (
    <View style={{ gap: 12 }}>
      <Heading>{text.title}</Heading>
      <Muted>{text.accountNote}</Muted>
      {preferences ? (
        <Choices preferences={preferences} onChange={change} />
      ) : unknown ? (
        <View style={{ gap: 8 }}>
          <AlertMessage>{text.loadFailed}</AlertMessage>
          <Button label={t.common.tryAgain} variant="outline" onPress={retry} />
        </View>
      ) : (
        <LoadingState />
      )}
      {error && <AlertMessage>{error}</AlertMessage>}
    </View>
  );
}

interface ChoicesProps {
  readonly preferences: NotificationPreferences;
  readonly onChange: (next: NotificationPreferences) => void;
}

/** Os avisos: o interruptor e, ligado, quando ele sai. */
function Choices({ preferences, onChange }: ChoicesProps) {
  const text = useMessages().notifications;
  const { setlist, start } = preferences;
  const changeSetlist = (next: Partial<NotificationPreferences['setlist']>) =>
    onChange({ ...preferences, setlist: { ...setlist, ...next } });
  const changeStart = (next: Partial<NotificationPreferences['start']>) =>
    onChange({ ...preferences, start: { ...start, ...next } });
  return (
    <Panel>
      <SwitchRow
        label={text.setlist}
        value={setlist.enabled}
        onChange={(enabled) => changeSetlist({ enabled })}
      />
      {setlist.enabled && (
        <>
          <Muted>{text.setlistNote}</Muted>
          <Choice
            label={text.setlistLead}
            values={SETLIST_LEAD_DAYS}
            value={setlist.leadDays}
            name={text.daysBefore}
            onChange={(leadDays) => changeSetlist({ leadDays })}
          />
          <Choice
            label={text.setlistRepeat}
            values={SETLIST_REPEAT_HOURS}
            value={setlist.repeatHours}
            name={text.repeats}
            onChange={(repeatHours) => changeSetlist({ repeatHours })}
          />
        </>
      )}
      <SwitchRow
        label={text.start}
        value={start.enabled}
        onChange={(enabled) => changeStart({ enabled })}
      />
      {start.enabled && (
        <Choice
          label={text.startLead}
          values={START_LEAD_MINUTES}
          value={start.leadMinutes}
          name={text.minutesBefore}
          onChange={(leadMinutes) => changeStart({ leadMinutes })}
        />
      )}
      <SwitchRow
        label={text.roster}
        value={preferences.roster.enabled}
        onChange={(enabled) => onChange({ ...preferences, roster: { enabled } })}
      />
      {preferences.roster.enabled && <Muted>{text.rosterNote}</Muted>}
    </Panel>
  );
}

interface ChoiceProps<Value extends number | null> {
  readonly label: string;
  readonly values: readonly Value[];
  readonly value: Value;
  readonly name: (value: Value) => string;
  readonly onChange: (value: Value) => void;
}

/** Uma escolha entre os valores fixos do domínio; a lista só conhece texto. */
function Choice<Value extends number | null>(props: ChoiceProps<Value>) {
  const { label, values, value, name, onChange } = props;
  const keyOf = (option: Value) => (option === null ? 'once' : String(option));
  return (
    <SelectField
      label={label}
      value={keyOf(value)}
      options={values.map((option) => ({ value: keyOf(option), label: name(option) }))}
      onChange={(key) => {
        const chosen = values.find((option) => keyOf(option) === key);
        if (chosen !== undefined) onChange(chosen);
      }}
    />
  );
}
