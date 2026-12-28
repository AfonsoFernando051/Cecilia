'use client';

import { demoUsers } from '@missa/api-client/mock';
import { PASSWORD_MIN_LENGTH, PASSWORD_RESET_VALID_MINUTES } from '@missa/domain';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { StatusMessage } from '../../components/states';
import { Button } from '../../components/ui/button';
import { TextField } from '../../components/ui/field';
import { PasswordField } from '../../components/ui/password-field';
import { useFocusFirstInvalid } from '../../components/ui/use-focus-first-invalid';
import {
  demoAccountRole,
  findPasswordProblem,
  type InvalidPassword,
  describeRecoveryError,
  describeResetError,
  describeSignInError,
  describeSignUpError,
  findRecoveryProblem,
  findSignInProblems,
  findSignUpProblems,
  type SignInProblems,
  type SignUpProblems,
  useApi,
  useApiMode,
  useSession,
  useMessages,
} from '@missa/app-core';
import { LegalLinks } from '../legal/legal-links';
import { AuthFrame } from './auth-frame';
import { GoogleSignInOption } from './google-sign-in-option';
import { destinationAfterAuth } from '../../providers/onboarding-storage';

const DEMO_PASSWORD = 'demonstracao';
function useSubmit(action: () => Promise<void>, onError: (error: unknown) => string) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async (event?: FormEvent) => {
    event?.preventDefault();
    setPending(true);
    setError(null);
    try {
      await action();
    } catch (caught) {
      setError(onError(caught));
    } finally {
      setPending(false);
    }
  };
  return { pending, error, submit, clearError: () => setError(null) };
}

const noProblems = (problems: object) => Object.keys(problems).length === 0;

/**
 * Confere o formulário antes de chamar a API. `check` mostra os problemas e diz se pode seguir;
 * recusado, o foco vai ao primeiro campo com erro.
 */
function useCheckedSubmit(
  check: () => boolean,
  { submit, clearError }: { submit: () => Promise<void>; clearError: () => void },
) {
  const { formRef, focusFirstInvalid } = useFocusFirstInvalid();
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (check()) {
      void submit();
      return;
    }
    clearError();
    focusFirstInvalid();
  };
  return { formRef, onSubmit };
}

export function SignInScreen({ onCreateAccount }: { onCreateAccount?: () => void } = {}) {
  const t = useMessages();
  const router = useRouter();
  const session = useSession();
  const demo = useApiMode() === 'demo';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [problems, setProblems] = useState<SignInProblems>({});

  const signIn = async (address: string, secret: string) => {
    await session.signIn(address, secret);
    if (!onCreateAccount) router.replace(destinationAfterAuth());
  };
  const sending = useSubmit(
    () => signIn(email, password),
    (caught: unknown) => describeSignInError(caught, t),
  );
  const { pending, error } = sending;
  const { formRef, onSubmit } = useCheckedSubmit(() => {
    const found = findSignInProblems({ email, password }, t);
    setProblems(found);
    return noProblems(found);
  }, sending);

  return (
    <AuthFrame title={t.auth.enterTitle}>
      {onCreateAccount && <p>{t.joining.signInForLink}</p>}
      <form ref={formRef} className="grid gap-4" onSubmit={onSubmit} noValidate>
        <TextField
          label={t.common.email}
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.currentTarget.value)}
          required
          error={problems.email}
        />
        <PasswordField
          label={t.common.password}
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.currentTarget.value)}
          required
          error={problems.password ?? error}
        />
        <Button type="submit" disabled={pending}>
          {pending ? t.auth.entering : t.auth.enterTitle}
        </Button>
      </form>
      <GoogleSignInOption stayOnPage={Boolean(onCreateAccount)} />
      {demo && (
        <section className="grid gap-3" aria-labelledby="demo-title">
          <h2 id="demo-title" className="text-lg">
            {t.auth.demoAccounts}
          </h2>
          <div className="divided border-y border-border">
            {demoUsers.map((demo) => (
              <Button
                key={demo.id}
                variant="ghost"
                className="w-full justify-between"
                disabled={pending}
                onClick={() => void signIn(demo.email, DEMO_PASSWORD).catch(() => undefined)}
              >
                <span>{demo.displayName}</span>
                <span className="text-sm font-normal text-muted-foreground">
                  {demoAccountRole(demo.id, t)}
                </span>
              </Button>
            ))}
          </div>
        </section>
      )}
      <p className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
        {onCreateAccount ? (
          <Button variant="ghost" onClick={onCreateAccount}>
            {t.auth.createAccount}
          </Button>
        ) : (
          <Link href="/sign-up">{t.auth.createAccount}</Link>
        )}
        {!onCreateAccount && <Link href="/recover">{t.auth.forgotPassword}</Link>}
        {!onCreateAccount && <Link href="/about">{t.about.link}</Link>}
      </p>
    </AuthFrame>
  );
}

export function SignUpScreen({ onSignIn }: { onSignIn?: () => void } = {}) {
  const t = useMessages();
  const router = useRouter();
  const session = useSession();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirmation: '' });
  const [problems, setProblems] = useState<SignUpProblems>({});

  const sending = useSubmit(
    async () => {
      await session.signUp(form.name, form.email, form.password);
      if (!onSignIn) router.replace(destinationAfterAuth());
    },
    (caught: unknown) => describeSignUpError(caught, t),
  );
  const { pending, error } = sending;
  const { formRef, onSubmit } = useCheckedSubmit(() => {
    const found = findSignUpProblems(form, t);
    setProblems(found);
    return noProblems(found);
  }, sending);

  const update = (field: keyof typeof form) => (event: { currentTarget: { value: string } }) => {
    const { value } = event.currentTarget;
    setForm((current) => ({ ...current, [field]: value }));
  };

  return (
    <AuthFrame title={t.auth.createAccount}>
      {onSignIn && <p>{t.joining.signInForLink}</p>}
      <form ref={formRef} className="grid gap-4" onSubmit={onSubmit} noValidate>
        <TextField
          label={t.auth.name}
          autoComplete="name"
          value={form.name}
          onChange={update('name')}
          required
          error={problems.name}
        />
        <TextField
          label={t.common.email}
          type="email"
          autoComplete="email"
          value={form.email}
          onChange={update('email')}
          required
          error={problems.email ?? error}
        />
        <PasswordField
          label={t.common.password}
          autoComplete="new-password"
          value={form.password}
          onChange={update('password')}
          hint={t.auth.passwordHint(PASSWORD_MIN_LENGTH)}
          error={problems.password}
          required
        />
        <PasswordField
          label={t.auth.repeatPassword}
          autoComplete="new-password"
          value={form.confirmation}
          onChange={update('confirmation')}
          error={problems.confirmation}
          required
        />
        <Button type="submit" disabled={pending}>
          {pending ? t.auth.creatingAccount : t.auth.createAccount}
        </Button>
      </form>
      <GoogleSignInOption stayOnPage={Boolean(onSignIn)} />
      <LegalLinks labels={t.legal} />
      <p className="text-sm">
        {t.auth.haveAccount}{' '}
        {onSignIn ? (
          <Button variant="ghost" onClick={onSignIn}>
            {t.auth.enterTitle}
          </Button>
        ) : (
          <Link href="/sign-in">{t.auth.enterTitle}</Link>
        )}
      </p>
    </AuthFrame>
  );
}

export function RecoverScreen() {
  const t = useMessages();
  const api = useApi();
  const demo = useApiMode() === 'demo';
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const sending = useSubmit(
    async () => {
      setSent(false);
      await api.session.requestPasswordReset(email.trim());
      setSent(true);
    },
    (caught) => describeRecoveryError(caught, t),
  );
  const { pending, error } = sending;
  const { formRef, onSubmit } = useCheckedSubmit(() => {
    const found = findRecoveryProblem(email, t);
    setProblem(found);
    if (found) setSent(false);
    return found === null;
  }, sending);

  return (
    <AuthFrame title={t.auth.recoverTitle}>
      <p className="text-sm text-muted-foreground">
        {t.auth.recoverIntro(PASSWORD_RESET_VALID_MINUTES)}
      </p>
      <form ref={formRef} className="grid gap-4" onSubmit={onSubmit} noValidate>
        <TextField
          label={t.common.email}
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.currentTarget.value)}
          error={problem ?? error}
          required
        />
        <Button type="submit" disabled={pending}>
          {t.auth.sendInstructions}
        </Button>
      </form>
      {sent && (
        <StatusMessage>
          {t.auth.instructionsSent}
          {demo && ` ${t.auth.sendingSimulated}`}
        </StatusMessage>
      )}
      <p className="text-sm">
        <Link href="/sign-in">{t.auth.backToSignIn}</Link>
      </p>
    </AuthFrame>
  );
}

/**
 * Token do link, que vem no fragmento do endereço. É retirado da barra para não ficar no
 * histórico. `undefined` enquanto o endereço não foi lido.
 */
function useLinkToken() {
  const [token, setToken] = useState<string | null>();
  useEffect(() => {
    const found = new URLSearchParams(window.location.hash.slice(1)).get('token');
    if (found) window.history.replaceState(null, '', window.location.pathname);
    // O efeito pode rodar duas vezes; a segunda já não vê o fragmento.
    setToken((current) => found ?? current ?? null);
  }, []);
  return token;
}

function NewPasswordForm({ token, onDone }: { token: string; onDone: () => void }) {
  const t = useMessages();
  const api = useApi();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [invalid, setInvalid] = useState<InvalidPassword>({});
  const { pending, error, submit } = useSubmit(
    async () => {
      await api.session.resetPassword(token, password);
      onDone();
    },
    (caught: unknown) => describeResetError(caught, t),
  );

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const found = findPasswordProblem(password, confirmation, t);
    setInvalid(found);
    if (!found.password && !found.confirmation) void submit();
  };

  return (
    <form className="grid gap-4" onSubmit={onSubmit} noValidate>
      <PasswordField
        label={t.auth.newPassword}
        autoComplete="new-password"
        value={password}
        onChange={(e) => setPassword(e.currentTarget.value)}
        hint={t.auth.passwordHint(PASSWORD_MIN_LENGTH)}
        error={invalid.password}
        required
      />
      <PasswordField
        label={t.auth.repeatNewPassword}
        autoComplete="new-password"
        value={confirmation}
        onChange={(e) => setConfirmation(e.currentTarget.value)}
        error={invalid.confirmation}
        required
      />
      <Button type="submit" disabled={pending}>
        {pending ? t.common.saving : t.auth.saveNewPassword}
      </Button>
      {error && (
        <p role="alert" className="notice notice-danger">
          {error}
        </p>
      )}
    </form>
  );
}

export function ResetPasswordScreen() {
  const t = useMessages();
  const token = useLinkToken();
  const [done, setDone] = useState(false);

  return (
    <AuthFrame title={t.auth.resetTitle}>
      {done ? (
        <StatusMessage>{t.auth.passwordChanged}</StatusMessage>
      ) : token === null ? (
        <p className="notice notice-warning">{t.auth.incompleteLink}</p>
      ) : (
        token && <NewPasswordForm token={token} onDone={() => setDone(true)} />
      )}
      <p className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
        {done && <Link href="/sign-in">{t.auth.enterTitle}</Link>}
        <Link href="/recover">{t.auth.askNewLink}</Link>
      </p>
    </AuthFrame>
  );
}
