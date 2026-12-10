import {
  findPasswordProblem,
  type InvalidPassword,
  describeSignUpError,
  useSession,
  useMessages,
} from '@missa/app-core';
import { PASSWORD_MIN_LENGTH } from '@missa/domain';
import { useState } from 'react';
import { Button } from '../../ui/button';
import { PasswordField } from '../../ui/password-field';
import { Muted } from '../../ui/text';
import { TextField } from '../../ui/text-field';
import { AuthFrame } from './auth-frame';
import { GoogleButton } from './google-button';
import { useSubmit } from './use-submit';

export function SignUpScreen({ onSignIn }: { onSignIn?: () => void } = {}) {
  const t = useMessages();
  const session = useSession();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [invalid, setInvalid] = useState<InvalidPassword>({});
  const { pending, error, submit } = useSubmit((caught: unknown) => describeSignUpError(caught, t));

  const onSubmit = () => {
    const found = findPasswordProblem(password, confirmation, t);
    setInvalid(found);
    if (!found.password && !found.confirmation) {
      void submit(() => session.signUp(name, email, password));
    }
  };

  return (
    <AuthFrame title={t.auth.createAccount} back={!onSignIn}>
      {onSignIn && <Muted>{t.joining.signInForLink}</Muted>}
      <TextField label={t.auth.name} value={name} onChangeText={setName} autoComplete="name" />
      <TextField
        label={t.common.email}
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        error={error}
      />
      <PasswordField
        label={t.common.password}
        value={password}
        onChangeText={setPassword}
        autoComplete="new-password"
        hint={t.auth.passwordHint(PASSWORD_MIN_LENGTH)}
        error={invalid.password}
      />
      <PasswordField
        label={t.auth.repeatPassword}
        value={confirmation}
        onChangeText={setConfirmation}
        autoComplete="new-password"
        error={invalid.confirmation}
      />
      <Button label={t.auth.createAccount} disabled={pending} onPress={onSubmit} />
      <GoogleButton />
      {onSignIn && <Button label={t.auth.enterTitle} variant="ghost" onPress={onSignIn} />}
    </AuthFrame>
  );
}
