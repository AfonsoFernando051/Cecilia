import { demoUsers } from '@missa/api-client/mock';
import {
  demoAccountRole,
  describeSignInError,
  findSignInProblems,
  useApiMode,
  useSession,
  useMessages,
  type SignInProblems,
} from '@missa/app-core';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import type { TextInputInstance } from 'react-native';
import { Button } from '../../ui/button';
import { Heading, Muted } from '../../ui/text';
import { PasswordField } from '../../ui/password-field';
import { TextField } from '../../ui/text-field';
import { useFocusFirstInvalid } from '../../ui/use-focus-first-invalid';
import { AuthFrame } from './auth-frame';
import { GoogleButton } from './google-button';
import { useSubmit } from './use-submit';

const DEMO_PASSWORD = 'demonstracao';

/** A navegação para as abas acontece pela guarda de rotas quando a sessão muda. */
export function SignInScreen({ onCreateAccount }: { onCreateAccount?: () => void } = {}) {
  const t = useMessages();
  const session = useSession();
  const demo = useApiMode() === 'demo';
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [problems, setProblems] = useState<SignInProblems>({});
  const emailField = useRef<TextInputInstance>(null);
  const passwordField = useRef<TextInputInstance>(null);
  const focusFirstInvalid = useFocusFirstInvalid([
    [emailField, problems.email],
    [passwordField, problems.password],
  ]);
  const { pending, error, submit } = useSubmit((caught: unknown) => describeSignInError(caught, t));
  const signIn = (address: string, secret: string) =>
    void submit(() => session.signIn(address, secret));
  // O que falta é dito no campo; o que foi digitado vai ao servidor, que recusa sem dizer o porquê.
  const onSubmit = () => {
    const found = findSignInProblems({ email, password }, t);
    setProblems(found);
    if (found.email || found.password) focusFirstInvalid();
    else signIn(email, password);
  };

  return (
    <AuthFrame title={t.auth.enterTitle}>
      {onCreateAccount && <Muted>{t.joining.signInForLink}</Muted>}
      <TextField
        ref={emailField}
        label={t.common.email}
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        error={problems.email}
      />
      <PasswordField
        ref={passwordField}
        label={t.common.password}
        value={password}
        onChangeText={setPassword}
        autoComplete="current-password"
        error={problems.password ?? error}
      />
      <Button label={t.auth.enterTitle} disabled={pending} onPress={onSubmit} />
      <GoogleButton />
      {demo && (
        <>
          <Heading>{t.auth.demoAccounts}</Heading>
          {demoUsers.map((user) => (
            <Button
              key={user.id}
              label={`${user.displayName} · ${demoAccountRole(user.id, t)}`}
              accessibilityLabel={t.auth.enterAs(user.displayName)}
              variant="outline"
              disabled={pending}
              onPress={() => signIn(user.email, DEMO_PASSWORD)}
            />
          ))}
        </>
      )}
      <Button
        label={t.auth.createAccount}
        variant="ghost"
        onPress={onCreateAccount ?? (() => router.push('/sign-up'))}
      />
      {!onCreateAccount && (
        <Button
          label={t.auth.forgotPassword}
          variant="ghost"
          onPress={() => router.push('/recover')}
        />
      )}
    </AuthFrame>
  );
}
