'use client';

import { isApiError } from '@missa/api-client';
import { demoUsers } from '@missa/api-client/mock';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { StatusMessage } from '../../components/states';
import { Button } from '../../components/ui/button';
import { TextField } from '../../components/ui/field';
import { useApi } from '../../providers/data-provider';
import { describeError } from '../errors/api-error-message';
import { useSession } from '../session/session';
import { AuthFrame } from './auth-frame';

const MIN_PASSWORD_LENGTH = 8;
const DEMO_PASSWORD = 'demonstracao';
const DEMO_ROLES: Readonly<Record<string, string>> = {
  'user-ana': 'coordenação',
  'user-bruno': 'músico',
  'user-carla': 'vocal e moderação',
};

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
  return { pending, error, submit };
}

export function SignInScreen() {
  const router = useRouter();
  const session = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const signIn = async (address: string, secret: string) => {
    await session.signIn(address, secret);
    router.replace('/');
  };
  const { pending, error, submit } = useSubmit(
    () => signIn(email, password),
    (caught) =>
      isApiError(caught) && caught.kind === 'unauthorized'
        ? 'E-mail ou senha inválidos.'
        : describeError(caught).message,
  );

  return (
    <AuthFrame title="Entrar">
      <form className="grid gap-4" onSubmit={submit} noValidate>
        <TextField
          label="E-mail"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.currentTarget.value)}
          required
        />
        <TextField
          label="Senha"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.currentTarget.value)}
          required
          error={error}
        />
        <Button type="submit" disabled={pending}>
          {pending ? 'Entrando…' : 'Entrar'}
        </Button>
      </form>
      <section className="grid gap-3" aria-labelledby="demo-title">
        <h2 id="demo-title" className="text-lg">
          Contas de demonstração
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
                {DEMO_ROLES[demo.id]}
              </span>
            </Button>
          ))}
        </div>
      </section>
      <p className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
        <Link href="/sign-up">Criar conta</Link>
        <Link href="/recover">Esqueci a senha</Link>
      </p>
    </AuthFrame>
  );
}

export function SignUpScreen() {
  const router = useRouter();
  const session = useSession();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const { pending, error, submit } = useSubmit(
    async () => {
      await session.signUp(form.name, form.email, form.password);
      router.replace('/onboarding');
    },
    (caught) =>
      isApiError(caught) && caught.kind === 'conflict'
        ? 'Já existe uma conta com este e-mail.'
        : describeError(caught).message,
  );

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (form.password.length < MIN_PASSWORD_LENGTH) {
      setPasswordError('Use pelo menos 8 caracteres.');
      return;
    }
    setPasswordError(null);
    void submit();
  };

  const update = (field: keyof typeof form) => (event: { currentTarget: { value: string } }) => {
    const { value } = event.currentTarget;
    setForm((current) => ({ ...current, [field]: value }));
  };

  return (
    <AuthFrame title="Criar conta">
      <form className="grid gap-4" onSubmit={onSubmit} noValidate>
        <TextField
          label="Nome"
          autoComplete="name"
          value={form.name}
          onChange={update('name')}
          required
        />
        <TextField
          label="E-mail"
          type="email"
          autoComplete="email"
          value={form.email}
          onChange={update('email')}
          required
          error={error}
        />
        <TextField
          label="Senha"
          type="password"
          autoComplete="new-password"
          value={form.password}
          onChange={update('password')}
          hint="Mínimo de 8 caracteres."
          error={passwordError}
          required
        />
        <Button type="submit" disabled={pending}>
          {pending ? 'Criando…' : 'Criar conta'}
        </Button>
      </form>
      <p className="text-sm">
        Já tem conta? <Link href="/sign-in">Entrar</Link>
      </p>
    </AuthFrame>
  );
}

export function RecoverScreen() {
  const api = useApi();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const { pending, error, submit } = useSubmit(
    async () => {
      await api.session.requestPasswordReset(email);
      setSent(true);
    },
    (caught) => describeError(caught).message,
  );

  return (
    <AuthFrame title="Recuperar senha">
      <form className="grid gap-4" onSubmit={submit} noValidate>
        <TextField
          label="E-mail"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.currentTarget.value)}
          error={error}
          required
        />
        <Button type="submit" disabled={pending}>
          Enviar instruções
        </Button>
      </form>
      {sent && (
        <StatusMessage>
          Se houver uma conta com este e-mail, ela receberá as instruções. Envio simulado: nenhum
          e-mail é enviado no protótipo.
        </StatusMessage>
      )}
      <p className="text-sm">
        <Link href="/sign-in">Voltar para o login</Link>
      </p>
    </AuthFrame>
  );
}
