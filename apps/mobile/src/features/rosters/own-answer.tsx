import { useMessages, type RosterController } from '@missa/app-core';
import { ROSTER_REASON_MAX, type RosterEntry } from '@missa/domain';
import { rosterFunctionNames } from '@missa/i18n';
import { Check, X } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { Button } from '../../ui/button';
import { Panel } from '../../ui/panel';
import { TextField } from '../../ui/text-field';
import { Muted, Strong } from '../../ui/text';

/** A resposta de quem está na escala: "Vou" vale no toque; "Não posso" aceita um motivo antes. */
export function OwnAnswer({
  roster,
  own,
}: {
  readonly roster: RosterController;
  readonly own: RosterEntry;
}) {
  const t = useMessages();
  const { spacing } = useTheme();
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState('');
  const decline = async () => {
    if (await roster.answer({ answer: 'not_going', reason })) setDeclining(false);
  };
  return (
    <Panel>
      <Strong>{`${t.roster.you}: ${rosterFunctionNames(own, t)}. ${t.roster.yourAnswer}`}</Strong>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] }}>
        <Button
          label={t.roster.go}
          icon={Check}
          variant={own.answer === 'going' && !declining ? 'primary' : 'outline'}
          selected={own.answer === 'going'}
          disabled={roster.saving}
          onPress={() => {
            setDeclining(false);
            void roster.answer({ answer: 'going' });
          }}
        />
        <Button
          label={t.roster.cannotGo}
          icon={X}
          variant={own.answer === 'not_going' || declining ? 'primary' : 'outline'}
          selected={own.answer === 'not_going'}
          expanded={declining}
          disabled={roster.saving}
          onPress={() => {
            setReason(own.reason ?? '');
            setDeclining(true);
          }}
        />
      </View>
      {declining && (
        <>
          <TextField
            label={t.roster.reason}
            hint={t.roster.reasonHint}
            value={reason}
            maxLength={ROSTER_REASON_MAX}
            onChangeText={setReason}
          />
          <Button
            label={t.roster.confirmCannotGo}
            disabled={roster.saving}
            onPress={() => void decline()}
          />
        </>
      )}
      <Muted>{t.roster.changeUntilStart}</Muted>
    </Panel>
  );
}
