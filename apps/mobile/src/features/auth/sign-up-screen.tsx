import { describeSignUpError, useSession } from '@missa/app-core';
import { useState } from 'react';
import { Button } from '../../ui/button';
import { TextField } from '../../ui/text-field';
import { AuthFrame } from './auth-frame';
import { useSubmit } from './use-submit';

const MIN_PASSWORD_LENGTH = 8;

export function SignUpScreen() {
  const session = useSession();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const { pending, error, submit } = useSubmit(describeSignUpError);

  const onSubmit = () => {
    if (password.length < MIN_PASSWORD_LENGTH) {
      setPasswordError('Use pelo menos 8 caracteres.');
      return;
    }
    setPasswordError(null);
    void submit(() => session.signUp(name, email, password));
  };

  return (
    <AuthFrame title="Criar conta" back>
      <TextField label="Nome" value={name} onChangeText={setName} autoComplete="name" />
      <TextField
        label="E-mail"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        error={error}
      />
      <TextField
        label="Senha"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="new-password"
        hint="Mínimo de 8 caracteres."
        error={passwordError}
      />
      <Button label="Criar conta" disabled={pending} onPress={onSubmit} />
    </AuthFrame>
  );
}
