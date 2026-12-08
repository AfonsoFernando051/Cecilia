'use client';

import { demoUsers } from '@missa/api-client/mock';
import { PASSWORD_MIN_LENGTH } from '@missa/domain';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { StatusMessage } from '../../components/states';
import { Button } from '../../components/ui/button';
import { TextField } from '../../components/ui/field';
import {
  demoAccountRole,
  describeError,
  describePasswordProblem,
  describeResetError,
  describeSignInError,
  describeSignUpError,
  useApi,
  useApiMode,
  useSession,
  useMessages,
} from '@missa/app-core';
import { AuthFrame } from './auth-frame';

const PASSWORD_HINT = `Mínimo de ${PASSWORD_MIN_LENGTH} caracteres.`;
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
  return { pending, error, submit };
}

export function SignInScreen() {
  const t = useMessages();
  const router = useRouter();
  const session = useSession();
  const demo = useApiMode() === 'demo';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const signIn = async (address: string, secret: string) => {
    await session.signIn(address, secret);
    router.replace('/');
  };
  const { pending, error, submit } = useSubmit(
    () => signIn(email, password),
    (caught: unknown) => describeSignInError(caught, t),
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
      {demo && (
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
                  {demoAccountRole(demo.id, t)}
                </span>
              </Button>
            ))}
          </div>
        </section>
      )}
      <p className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
        <Link href="/sign-up">Criar conta</Link>
        <Link href="/recover">Esqueci a senha</Link>
      </p>
    </AuthFrame>
  );
}

export function SignUpScreen() {
  const t = useMessages();
  const router = useRouter();
  const session = useSession();
  const demo = useApiMode() === 'demo';
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const { pending, error, submit } = useSubmit(
    async () => {
      await session.signUp(form.name, form.email, form.password);
      // No modo real os ministérios ainda não estão ligados: não há primeiros passos.
      router.replace(demo ? '/onboarding' : '/');
    },
    (caught: unknown) => describeSignUpError(caught, t),
  );

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const problem = describePasswordProblem(form.password, t);
    setPasswordError(problem);
    if (!problem) void submit();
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
          hint={PASSWORD_HINT}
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
  const t = useMessages();
  const api = useApi();
  const demo = useApiMode() === 'demo';
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const { pending, error, submit } = useSubmit(
    async () => {
      await api.session.requestPasswordReset(email);
      setSent(true);
    },
    (caught) => describeError(caught, t).message,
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
          Se houver uma conta com este e-mail, ela receberá as instruções.
          {demo && ' Envio simulado: nenhum e-mail é enviado no protótipo.'}
        </StatusMessage>
      )}
      <p className="text-sm">
        <Link href="/sign-in">Voltar para o login</Link>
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
  const [invalid, setInvalid] = useState<{ password?: string; confirmation?: string }>({});
  const { pending, error, submit } = useSubmit(
    async () => {
      await api.session.resetPassword(token, password);
      onDone();
    },
    (caught: unknown) => describeResetError(caught, t),
  );

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const problem = describePasswordProblem(password, t);
    if (problem) return setInvalid({ password: problem });
    if (confirmation !== password) return setInvalid({ confirmation: 'As senhas não são iguais.' });
    setInvalid({});
    void submit();
  };

  return (
    <form className="grid gap-4" onSubmit={onSubmit} noValidate>
      <TextField
        label="Nova senha"
        type="password"
        autoComplete="new-password"
        value={password}
        onChange={(e) => setPassword(e.currentTarget.value)}
        hint={PASSWORD_HINT}
        error={invalid.password}
        required
      />
      <TextField
        label="Repita a nova senha"
        type="password"
        autoComplete="new-password"
        value={confirmation}
        onChange={(e) => setConfirmation(e.currentTarget.value)}
        error={invalid.confirmation}
        required
      />
      <Button type="submit" disabled={pending}>
        {pending ? 'Salvando…' : 'Salvar nova senha'}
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
  const token = useLinkToken();
  const [done, setDone] = useState(false);

  return (
    <AuthFrame title="Redefinir senha">
      {done ? (
        <StatusMessage>
          Senha alterada. As sessões abertas foram encerradas: entre com a nova senha.
        </StatusMessage>
      ) : token === null ? (
        <p className="notice notice-warning">
          Este link está incompleto. Abra o link do e-mail de novo ou peça outro.
        </p>
      ) : (
        token && <NewPasswordForm token={token} onDone={() => setDone(true)} />
      )}
      <p className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
        {done && <Link href="/sign-in">Entrar</Link>}
        <Link href="/recover">Pedir um novo link</Link>
      </p>
    </AuthFrame>
  );
}
