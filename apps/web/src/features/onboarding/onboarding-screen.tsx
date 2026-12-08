'use client';

import { queryKeys } from '@missa/api-client';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { MockBadge } from '../../components/mock-badge';
import { Button } from '../../components/ui/button';
import { TextField } from '../../components/ui/field';
import { RequireAccount } from '../session/require-session';
import {
  describeError,
  describeInvitationError,
  useActiveMinistry,
  useApi,
  useApiMode,
  useSession,
  useSignOut,
  useMessages,
} from '@missa/app-core';

const DEMO_INVITATION_CODE = 'invitation-pending';

type Form = 'create' | 'join' | 'alone';

/** Quem ainda não participa de um ministério também precisa conseguir sair da conta. */
function LeaveAccount() {
  const t = useMessages();
  const { user } = useSession();
  const { signOut, pending, error } = useSignOut();
  const router = useRouter();

  const leave = async () => {
    if (await signOut()) router.replace('/sign-in');
  };

  return (
    <section className="grid justify-items-start gap-3 border-t pt-4">
      {user && <p className="text-sm text-muted-foreground">{t.account.signedInAs(user.email)}</p>}
      <Button variant="outline" disabled={pending} onClick={() => void leave()}>
        {t.account.signOut}
      </Button>
      {error && (
        <p role="alert" className="notice notice-danger">
          {error}
        </p>
      )}
    </section>
  );
}

/** Primeiro acesso: criar um ministério ou entrar por convite (RF02, RF03). */
export function OnboardingScreen() {
  return (
    <RequireAccount>
      <Onboarding />
    </RequireAccount>
  );
}

function Onboarding() {
  const t = useMessages();
  const api = useApi();
  const demo = useApiMode() === 'demo';
  const router = useRouter();
  const queryClient = useQueryClient();
  const { select, ministries, loaded } = useActiveMinistry();
  const hasSpace = ministries.some((mine) => mine.ministry.kind === 'personal');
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
      setError({ form: 'create', message: t.onboarding.missingMinistryName });
      return;
    }
    void enter('create', () => api.ministries.create({ name }));
  };

  const onJoin = (event: FormEvent) => {
    event.preventDefault();
    void enter('join', () => api.ministries.acceptInvitation(code.trim()));
  };

  return (
    <main id="content" className="frame grid gap-8 py-10">
      <header className="grid gap-2">
        <p className="eyebrow">{t.onboarding.firstSteps}</p>
        <h1>{t.onboarding.welcome}</h1>
        <p className="text-muted-foreground">{t.onboarding.introduction}</p>
        <hr className="gold-rule mt-4" />
      </header>
      <div className="grid gap-10 md:grid-cols-2">
        <form className="grid content-start gap-4" onSubmit={onCreate} noValidate>
          <h2>{t.onboarding.createMinistry}</h2>
          <p className="text-sm text-muted-foreground">{t.onboarding.creatorRole}</p>
          <TextField
            label={t.onboarding.ministryName}
            value={name}
            onChange={(e) => setName(e.currentTarget.value)}
            error={error?.form === 'create' ? error.message : null}
          />
          <Button type="submit" disabled={pending}>
            {t.onboarding.createMinistry}
          </Button>
        </form>
        <form className="grid content-start gap-4" onSubmit={onJoin} noValidate>
          <h2>{t.onboarding.joinTitle}</h2>
          {demo && (
            <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <MockBadge />
              {t.onboarding.tryTheCode} <code>{DEMO_INVITATION_CODE}</code>.
            </p>
          )}
          <TextField
            label={t.onboarding.invitationCode}
            value={code}
            onChange={(e) => setCode(e.currentTarget.value)}
            error={error?.form === 'join' ? error.message : null}
          />
          <Button type="submit" variant="outline" disabled={pending || !code.trim()}>
            {t.onboarding.joinMinistry}
          </Button>
        </form>
      </div>
      {loaded && !hasSpace && (
        <section className="grid justify-items-start gap-3 border-t pt-4">
          <h2>{t.onboarding.aloneTitle}</h2>
          <p className="text-sm text-muted-foreground">{t.onboarding.aloneDescription}</p>
          {error?.form === 'alone' && (
            <p role="alert" className="notice notice-danger">
              {error.message}
            </p>
          )}
          <Button
            variant="outline"
            disabled={pending}
            onClick={() => void enter('alone', () => api.ministries.openPersonalSpace())}
          >
            {t.onboarding.useAlone}
          </Button>
        </section>
      )}
      <LeaveAccount />
    </main>
  );
}
