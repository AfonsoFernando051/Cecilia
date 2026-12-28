'use client';

import { useMessages, useRosterForm, type RosterController } from '@missa/app-core';
import type { RosterEntry } from '@missa/domain';
import { useId } from 'react';
import { Button } from '../../components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../../components/ui/dialog';
import { SelectField, TextField } from '../../components/ui/field';

interface RosterDialogProps {
  readonly roster: RosterController;
  /** Quem já está na escala, para mudar as funções; `null` para escalar alguém. */
  readonly entry: RosterEntry | null;
  readonly onClose: () => void;
}

export function RosterDialog({ roster, entry, onClose }: RosterDialogProps) {
  const t = useMessages();
  const errorId = useId();
  const form = useRosterForm({
    entry,
    usedFunctions: roster.usedFunctions,
    onSave: roster.assign,
  });
  const everyoneAdded = !entry && roster.available.length === 0;
  return (
    <Dialog open onOpenChange={(open) => !open && !roster.saving && onClose()}>
      <DialogContent>
        <DialogTitle>{entry ? t.roster.changeOf(entry.displayName) : t.roster.add}</DialogTitle>
        <DialogDescription>
          {everyoneAdded ? t.roster.everyoneAdded : entry ? null : t.roster.addDescription}
        </DialogDescription>
        {!everyoneAdded && (
          <form
            noValidate
            className="grid gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              void form.save().then((saved) => saved && onClose());
            }}
          >
            {!entry && (
              <SelectField
                label={t.roster.person}
                value={form.person}
                error={form.missingPerson ? t.roster.missingPerson : null}
                onChange={(event) => form.choosePerson(event.currentTarget.value)}
              >
                <option value="" disabled>
                  {t.roster.choosePerson}
                </option>
                {roster.available.map(({ userId, displayName }) => (
                  <option key={userId} value={userId}>
                    {displayName}
                  </option>
                ))}
              </SelectField>
            )}
            <fieldset
              className="grid gap-1"
              aria-describedby={form.invalidFunctions ? errorId : undefined}
            >
              <legend className="text-sm font-semibold">{t.roster.functionsLabel}</legend>
              <div className="flex flex-wrap gap-x-4">
                {form.options.map(({ key, name, checked }) => (
                  <label key={key} className="flex min-h-11 items-center gap-2 font-normal">
                    <input type="checkbox" checked={checked} onChange={() => form.toggle(key)} />
                    {name}
                  </label>
                ))}
              </div>
              {form.invalidFunctions && (
                <p id={errorId} role="alert" className="field-error">
                  {form.invalidFunctions}
                </p>
              )}
            </fieldset>
            <TextField
              label={t.roster.otherFunctions}
              hint={t.roster.otherFunctionsHint}
              value={form.others}
              onChange={(event) => form.writeOthers(event.currentTarget.value)}
            />
            {roster.failure && (
              <p role="alert" className="notice notice-danger">
                {roster.failure}
              </p>
            )}
            <Button type="submit" disabled={roster.saving}>
              {roster.saving ? t.common.saving : t.roster.save}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
