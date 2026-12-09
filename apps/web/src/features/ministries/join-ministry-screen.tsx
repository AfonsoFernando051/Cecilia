'use client';

import { queryKeys } from '@missa/api-client';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { MockBadge } from '../../components/mock-badge';
import { PageHeader } from '../../components/page-header';
import { Button } from '../../components/ui/button';
import { TextField } from '../../components/ui/field';
import {
  describeError,
  describeInvitationError,
  useActiveMinistry,
  useApi,
  useApiMode,
  useMessages,
} from '@missa/app-core';

const DEMO_INVITATION_CODE = 'invitation-pending';

type Form = 'create' | 'join';

/** Criar um ministério ou entrar por convite, quando a pessoa quiser (RF02, RF03). */
export function JoinMinistryScreen() {
  const t = useMessages();
  const api = useApi();
  const demo = useApiMode() === 'demo';
  const router = useRouter();
  const queryClient = useQueryClient();
  const { select } = useActiveMinistry();
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState<{ form: Form; message: string } | null>(null);
  const [pending, setPending] = useState(false);

  const enter = async (form: Form, action: () => Promise<{ id: string }>) => {
    setPending(true);
    setError(null);
    try {
      const joined = await action();
      await queryClient.invalidateQueries({ queryKey: queryKeys.ministries });
      select(joined.id);
      router.replace('/');
    } catch (caught) {
      const message =
        form === 'join' ? describeInvitationError(caught, t) : describeError(caught, t).message;
      setError({ form, message });
    } finally {
      setPending(false);
    }
  };

  const onCreate = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) {
      setError({ form: 'create', message: t.joining.missingMinistryName });
      return;
    }
    void enter('create', () => api.ministries.create({ name }));
  };

  const onJoin = (event: FormEvent) => {
    event.preventDefault();
    void enter('join', () => api.ministries.acceptInvitation(code.trim()));
  };

  return (
    <div className="grid gap-8">
      <PageHeader title={t.ministries.createOrJoinMinistry} />
      <div className="grid gap-10 md:grid-cols-2">
        <form className="grid content-start gap-4" onSubmit={onCreate} noValidate>
          <h2>{t.joining.createMinistry}</h2>
          <p className="text-sm text-muted-foreground">{t.joining.creatorRole}</p>
          <TextField
            label={t.joining.ministryName}
            value={name}
            onChange={(e) => setName(e.currentTarget.value)}
            error={error?.form === 'create' ? error.message : null}
          />
          <Button type="submit" disabled={pending}>
            {t.joining.createMinistry}
          </Button>
        </form>
        <form className="grid content-start gap-4" onSubmit={onJoin} noValidate>
          <h2>{t.joining.joinTitle}</h2>
          {demo && (
            <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <MockBadge />
              {t.joining.tryTheCode} <code>{DEMO_INVITATION_CODE}</code>.
            </p>
          )}
          <TextField
            label={t.joining.invitationCode}
            value={code}
            onChange={(e) => setCode(e.currentTarget.value)}
            error={error?.form === 'join' ? error.message : null}
          />
          <Button type="submit" variant="outline" disabled={pending || !code.trim()}>
            {t.joining.joinMinistry}
          </Button>
        </form>
      </div>
    </div>
  );
}
