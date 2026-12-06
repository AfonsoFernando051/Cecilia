'use client';

import { queryKeys } from '@missa/api-client';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { MockBadge } from '../../components/mock-badge';
import { LoadingState } from '../../components/states';
import { Button } from '../../components/ui/button';
import { TextField } from '../../components/ui/field';
import {
  describeError,
  describeInvitationError,
  useActiveMinistry,
  useApi,
  useApiMode,
} from '@missa/app-core';

/** No modo real os ministérios ainda não estão ligados à API: volta para a conta. */
export function OnboardingScreen() {
  const real = useApiMode() === 'real';
  const router = useRouter();
  useEffect(() => {
    if (real) router.replace('/');
  }, [real, router]);
  return real ? <LoadingState /> : <Onboarding />;
}

/** Primeiro acesso: criar um ministério ou entrar por convite (RF02, RF03). */
function Onboarding() {
  const api = useApi();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { select } = useActiveMinistry();
  const [ministry, setMinistry] = useState({ name: '', community: '' });
  const [code, setCode] = useState('');
  const [error, setError] = useState<{ form: 'create' | 'join'; message: string } | null>(null);
  const [pending, setPending] = useState(false);

  const enter = async (form: 'create' | 'join', action: () => Promise<{ id: string }>) => {
    setPending(true);
    setError(null);
    try {
      const joined = await action();
      await queryClient.invalidateQueries({ queryKey: queryKeys.ministries });
      select(joined.id);
      router.replace('/');
    } catch (caught) {
      const message =
        form === 'join' ? describeInvitationError(caught) : describeError(caught).message;
      setError({ form, message });
    } finally {
      setPending(false);
    }
  };

  const onCreate = (event: FormEvent) => {
    event.preventDefault();
    if (!ministry.name.trim()) {
      setError({ form: 'create', message: 'Informe o nome do ministério.' });
      return;
    }
    void enter('create', () => api.ministries.create(ministry));
  };

  const onJoin = (event: FormEvent) => {
    event.preventDefault();
    void enter('join', () => api.ministries.acceptInvitation(code.trim()));
  };

  return (
    <main id="content" className="frame grid gap-8 py-10">
      <header className="grid gap-2">
        <p className="eyebrow">Primeiros passos</p>
        <h1>Bem-vindo ao Missa Música</h1>
        <p className="text-muted-foreground">
          Para preparar repertórios, crie o ministério da sua comunidade ou entre em um com o código
          de convite.
        </p>
        <hr className="gold-rule mt-4" />
      </header>
      <div className="grid gap-10 md:grid-cols-2">
        <form className="grid content-start gap-4" onSubmit={onCreate} noValidate>
          <h2>Criar ministério</h2>
          <p className="text-sm text-muted-foreground">
            Você será a coordenação, com todas as permissões.
          </p>
          <TextField
            label="Nome do ministério"
            value={ministry.name}
            onChange={(e) => setMinistry({ ...ministry, name: e.currentTarget.value })}
            error={error?.form === 'create' ? error.message : null}
          />
          <TextField
            label="Comunidade"
            value={ministry.community}
            onChange={(e) => setMinistry({ ...ministry, community: e.currentTarget.value })}
          />
          <Button type="submit" disabled={pending}>
            Criar ministério
          </Button>
        </form>
        <form className="grid content-start gap-4" onSubmit={onJoin} noValidate>
          <h2>Entrar com convite</h2>
          <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <MockBadge />
            Para testar, use o código <code>invitation-pending</code>.
          </p>
          <TextField
            label="Código do convite"
            value={code}
            onChange={(e) => setCode(e.currentTarget.value)}
            error={error?.form === 'join' ? error.message : null}
          />
          <Button type="submit" variant="outline" disabled={pending || !code.trim()}>
            Entrar no ministério
          </Button>
        </form>
      </div>
    </main>
  );
}
