import { useMessages, useRosterForm, type RosterController } from '@missa/app-core';
import type { RosterEntry } from '@missa/domain';
import { Button } from '../../ui/button';
import { Panel } from '../../ui/panel';
import { SelectField } from '../../ui/select-field';
import { AlertMessage } from '../../ui/states';
import { SwitchRow } from '../../ui/switch-row';
import { TextField } from '../../ui/text-field';
import { Heading, Muted, Strong } from '../../ui/text';
import { useFocusOnOpen } from '../../ui/use-focus-on-open';

interface RosterFormProps {
  readonly roster: RosterController;
  /** Quem já está na escala, para mudar as funções; `null` para escalar alguém. */
  readonly entry: RosterEntry | null;
  readonly onClose: () => void;
}

export function RosterForm({ roster, entry, onClose }: RosterFormProps) {
  const t = useMessages();
  const heading = useFocusOnOpen();
  const form = useRosterForm({
    entry,
    usedFunctions: roster.usedFunctions,
    onSave: roster.assign,
  });
  const everyoneAdded = !entry && roster.available.length === 0;
  const save = async () => {
    if (await form.save()) onClose();
  };
  return (
    <Panel>
      <Heading ref={heading}>{entry ? t.roster.changeOf(entry.displayName) : t.roster.add}</Heading>
      {everyoneAdded ? (
        <Muted>{t.roster.everyoneAdded}</Muted>
      ) : (
        <>
          {!entry && (
            <>
              <Muted>{t.roster.addDescription}</Muted>
              <SelectField
                label={t.roster.person}
                value={form.person}
                options={roster.available.map(({ userId, displayName }) => ({
                  value: userId,
                  label: displayName,
                }))}
                onChange={form.choosePerson}
              />
              {form.missingPerson && <AlertMessage>{t.roster.missingPerson}</AlertMessage>}
            </>
          )}
          <Strong>{t.roster.functionsLabel}</Strong>
          {form.options.map(({ key, name, checked }) => (
            <SwitchRow key={key} label={name} value={checked} onChange={() => form.toggle(key)} />
          ))}
          <TextField
            label={t.roster.otherFunctions}
            hint={t.roster.otherFunctionsHint}
            value={form.others}
            onChangeText={form.writeOthers}
          />
          {form.invalidFunctions && <AlertMessage>{form.invalidFunctions}</AlertMessage>}
          {roster.failure && <AlertMessage>{roster.failure}</AlertMessage>}
          <Button
            label={roster.saving ? t.common.saving : t.roster.save}
            disabled={roster.saving}
            onPress={() => void save()}
          />
        </>
      )}
      <Button label={t.common.back} variant="ghost" disabled={roster.saving} onPress={onClose} />
    </Panel>
  );
}
