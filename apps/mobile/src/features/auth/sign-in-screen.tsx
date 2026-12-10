import { demoUsers } from '@missa/api-client/mock';
import {
  demoAccountRole,
  describeSignInError,
  useApiMode,
  useSession,
  useMessages,
} from '@missa/app-core';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Button } from '../../ui/button';
import { Heading, Muted } from '../../ui/text';
import { PasswordField } from '../../ui/password-field';
import { TextField } from '../../ui/text-field';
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
  const { pending, error, submit } = useSubmit((caught: unknown) => describeSignInError(caught, t));
  const signIn = (address: string, secret: string) =>
    void submit(() => session.signIn(address, secret));

  return (
    <AuthFrame title={t.auth.enterTitle}>
      {onCreateAccount && <Muted>{t.joining.signInForLink}</Muted>}
      <TextField
        label={t.common.email}
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
      />
      <PasswordField
        label={t.common.password}
        value={password}
        onChangeText={setPassword}
        autoComplete="current-password"
        error={error}
      />
      <Button
        label={t.auth.enterTitle}
        disabled={pending}
        onPress={() => signIn(email, password)}
      />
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
