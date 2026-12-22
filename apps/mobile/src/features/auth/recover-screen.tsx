import {
  describeRecoveryError,
  findRecoveryProblem,
  useApi,
  useApiMode,
  useMessages,
} from '@missa/app-core';
import { PASSWORD_RESET_VALID_MINUTES } from '@missa/domain';
import { useRef, useState } from 'react';
import type { TextInputInstance } from 'react-native';
import { Button } from '../../ui/button';
import { StatusMessage } from '../../ui/states';
import { Muted } from '../../ui/text';
import { TextField } from '../../ui/text-field';
import { useFocusFirstInvalid } from '../../ui/use-focus-first-invalid';
import { AuthFrame } from './auth-frame';
import { useSubmit } from './use-submit';

/** Recuperação de senha (RF01): diz se a conta não existe ou se o envio falhou. */
export function RecoverScreen() {
  const t = useMessages();
  const api = useApi();
  const demo = useApiMode() === 'demo';
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const emailField = useRef<TextInputInstance>(null);
  const focusFirstInvalid = useFocusFirstInvalid([[emailField, problem]]);
  const { pending, error, submit } = useSubmit((caught) => describeRecoveryError(caught, t));

  // Só a forma do endereço é conferida aqui; se a conta existe, quem diz é o servidor.
  const request = () => {
    const found = findRecoveryProblem(email, t);
    setProblem(found);
    setSent(false);
    if (found) {
      focusFirstInvalid();
      return;
    }
    void submit(async () => {
      await api.session.requestPasswordReset(email.trim());
      setSent(true);
    });
  };

  return (
    <AuthFrame title={t.auth.recoverTitle} back>
      <Muted>{t.auth.recoverIntro(PASSWORD_RESET_VALID_MINUTES)}</Muted>
      <TextField
        ref={emailField}
        label={t.common.email}
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        error={problem ?? error}
      />
      <Button label={t.auth.sendInstructions} disabled={pending} onPress={request} />
      {sent && (
        <StatusMessage>
          {demo ? `${t.auth.instructionsSent} ${t.auth.sendingSimulated}` : t.auth.instructionsSent}
        </StatusMessage>
      )}
    </AuthFrame>
  );
}
