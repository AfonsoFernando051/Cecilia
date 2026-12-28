'use client';

import { useMessages, type RosterController } from '@missa/app-core';
import { ROSTER_REASON_MAX, type RosterEntry } from '@missa/domain';
import { rosterFunctionNames } from '@missa/i18n';
import { Check, X } from 'lucide-react';
import { useId, useState } from 'react';
import { Button } from '../../components/ui/button';
import { TextField } from '../../components/ui/field';

/** A resposta de quem está na escala: "Vou" vale no toque; "Não posso" aceita um motivo antes. */
export function OwnAnswer({
  roster,
  own,
}: {
  readonly roster: RosterController;
  readonly own: RosterEntry;
}) {
  const t = useMessages();
  const titleId = useId();
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState('');
  const decline = async () => {
    if (await roster.answer({ answer: 'not_going', reason })) setDeclining(false);
  };
  return (
    <div role="group" aria-labelledby={titleId} className="panel grid gap-3 p-4">
      <p id={titleId} className="font-semibold">
        {t.roster.you}: {rosterFunctionNames(own, t)}. {t.roster.yourAnswer}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button
          variant={own.answer === 'going' && !declining ? 'default' : 'outline'}
          aria-pressed={own.answer === 'going'}
          disabled={roster.saving}
          onClick={() => {
            setDeclining(false);
            void roster.answer({ answer: 'going' });
          }}
        >
          <Check aria-hidden />
          {t.roster.go}
        </Button>
        <Button
          variant={own.answer === 'not_going' || declining ? 'default' : 'outline'}
          aria-pressed={own.answer === 'not_going'}
          aria-expanded={declining}
          disabled={roster.saving}
          onClick={() => {
            setReason(own.reason ?? '');
            setDeclining(true);
          }}
        >
          <X aria-hidden />
          {t.roster.cannotGo}
        </Button>
      </div>
      {declining && (
        <form
          className="grid justify-items-start gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            void decline();
          }}
        >
          <div className="w-full max-w-md">
            <TextField
              label={t.roster.reason}
              hint={t.roster.reasonHint}
              value={reason}
              maxLength={ROSTER_REASON_MAX}
              onChange={(event) => setReason(event.currentTarget.value)}
            />
          </div>
          <Button type="submit" disabled={roster.saving}>
            {t.roster.confirmCannotGo}
          </Button>
        </form>
      )}
      <p className="text-sm text-muted-foreground">{t.roster.changeUntilStart}</p>
    </div>
  );
}
