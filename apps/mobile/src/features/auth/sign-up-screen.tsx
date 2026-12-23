import {
  findSignUpProblems,
  type SignUpProblems,
  describeSignUpError,
  useSession,
  useMessages,
} from '@missa/app-core';
import { PASSWORD_MIN_LENGTH } from '@missa/domain';
import { useRef, useState } from 'react';
import type { TextInputInstance } from 'react-native';
import { Button } from '../../ui/button';
import { PasswordField } from '../../ui/password-field';
import { Muted } from '../../ui/text';
import { TextField } from '../../ui/text-field';
import { useFocusFirstInvalid } from '../../ui/use-focus-first-invalid';
import { LegalInfo } from '../legal/legal-info';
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
  const [invalid, setInvalid] = useState<SignUpProblems>({});
  const nameField = useRef<TextInputInstance>(null);
  const emailField = useRef<TextInputInstance>(null);
  const passwordField = useRef<TextInputInstance>(null);
  const confirmationField = useRef<TextInputInstance>(null);
  const focusFirstInvalid = useFocusFirstInvalid([
    [nameField, invalid.name],
    [emailField, invalid.email],
    [passwordField, invalid.password],
    [confirmationField, invalid.confirmation],
  ]);
  const { pending, error, submit } = useSubmit((caught: unknown) => describeSignUpError(caught, t));

  const onSubmit = () => {
    const found = findSignUpProblems({ name, email, password, confirmation }, t);
    setInvalid(found);
    if (Object.keys(found).length > 0) focusFirstInvalid();
    else void submit(() => session.signUp(name, email, password));
  };

  return (
    <AuthFrame title={t.auth.createAccount} back={!onSignIn}>
      {onSignIn && <Muted>{t.joining.signInForLink}</Muted>}
      <TextField
        ref={nameField}
        label={t.auth.name}
        value={name}
        onChangeText={setName}
        autoComplete="name"
        error={invalid.name}
      />
      <TextField
        ref={emailField}
        label={t.common.email}
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        error={invalid.email ?? error}
      />
      <PasswordField
        ref={passwordField}
        label={t.common.password}
        value={password}
        onChangeText={setPassword}
        autoComplete="new-password"
        hint={t.auth.passwordHint(PASSWORD_MIN_LENGTH)}
        error={invalid.password}
      />
      <PasswordField
        ref={confirmationField}
        label={t.auth.repeatPassword}
        value={confirmation}
        onChangeText={setConfirmation}
        autoComplete="new-password"
        error={invalid.confirmation}
      />
      <Button label={t.auth.createAccount} disabled={pending} onPress={onSubmit} />
      <GoogleButton />
      <LegalInfo />
      {onSignIn && <Button label={t.auth.enterTitle} variant="ghost" onPress={onSignIn} />}
    </AuthFrame>
  );
}
