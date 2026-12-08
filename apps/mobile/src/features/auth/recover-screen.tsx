import { describeError, useApi, useApiMode, useMessages } from '@missa/app-core';
import { useState } from 'react';
import { Button } from '../../ui/button';
import { StatusMessage } from '../../ui/states';
import { TextField } from '../../ui/text-field';
import { AuthFrame } from './auth-frame';
import { useSubmit } from './use-submit';

/** Recuperação de senha (RF01); a resposta não revela se a conta existe. */
export function RecoverScreen() {
  const t = useMessages();
  const api = useApi();
  const demo = useApiMode() === 'demo';
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const { pending, error, submit } = useSubmit((caught) => describeError(caught, t).message);

  const request = () =>
    void submit(async () => {
      setSent(false);
      await api.session.requestPasswordReset(email);
      setSent(true);
    });

  return (
    <AuthFrame title="Recuperar senha" back>
      <TextField
        label="E-mail"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        error={error}
      />
      <Button label="Enviar instruções" disabled={pending} onPress={request} />
      {sent && (
        <StatusMessage>
          {demo
            ? 'Se houver uma conta com este e-mail, ela receberá as instruções. Envio simulado: nenhum e-mail é enviado no protótipo.'
            : 'Se houver uma conta com este e-mail, ela receberá as instruções.'}
        </StatusMessage>
      )}
    </AuthFrame>
  );
}
