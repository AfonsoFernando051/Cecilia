'use client';

import { queryKeys } from '@missa/api-client';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { MockBadge } from '../../components/mock-badge';
import { PageHeader } from '../../components/page-header';
import { Button } from '../../components/ui/button';
import { TextField } from '../../components/ui/field';
import {
  describeError,
  useActiveMinistry,
  useApi,
  useApiMode,
  useInvitation,
  useMessages,
} from '@missa/app-core';
import { InvitationDecision } from './invitation-decision';

const DEMO_INVITATION_CODE = 'invitation-pending';

/** Criar um ministério ou entrar por convite, quando a pessoa quiser (RF02, RF03). */
export function JoinMinistryScreen() {
  const t = useMessages();
  const api = useApi();
  const demo = useApiMode() === 'demo';
  const router = useRouter();
  const queryClient = useQueryClient();
  const { select } = useActiveMinistry();
  const joinId = useId();
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const invitation = useInvitation(() => router.replace('/'));

  // Um lado dá lugar ao outro, e o botão com o foco some: quem usa o teclado segue no que abriu.
  const decision = useRef<HTMLElement>(null);
  const codeField = useRef<HTMLInputElement>(null);
  const deciding = invitation.preview !== null;
  const wasDeciding = useRef(deciding);
  useEffect(() => {
    if (wasDeciding.current === deciding) return;
    wasDeciding.current = deciding;
    (deciding ? decision : codeField).current?.focus();
  }, [deciding]);

  const create = async () => {
    setPending(true);
    setError(null);
    try {
      const created = await api.ministries.create({ name });
      await queryClient.invalidateQueries({ queryKey: queryKeys.ministries });
      select(created.id);
      router.replace('/');
    } catch (caught) {
      setError(describeError(caught, t).message);
    } finally {
      setPending(false);
    }
  };

  const onCreate = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) {
      setError(t.joining.missingMinistryName);
      return;
    }
    void create();
  };

  const onJoin = (event: FormEvent) => {
    event.preventDefault();
    invitation.open(code.trim());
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
            error={error}
          />
          <Button type="submit" disabled={pending}>
            {t.joining.createMinistry}
          </Button>
        </form>
        {invitation.preview ? (
          <section
            ref={decision}
            tabIndex={-1}
            className="grid content-start gap-4"
            aria-labelledby={joinId}
          >
            <h2 id={joinId}>{t.joining.joinTitle}</h2>
            <InvitationDecision
              preview={invitation.preview}
              pending={invitation.pending}
              error={invitation.error}
              onJoin={invitation.join}
              onDismiss={invitation.dismiss}
            />
          </section>
        ) : (
          <form className="grid content-start gap-4" onSubmit={onJoin} noValidate>
            <h2>{t.joining.joinTitle}</h2>
            {demo && (
              <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <MockBadge />
                {t.joining.tryTheCode} <code>{DEMO_INVITATION_CODE}</code>.
              </p>
            )}
            <TextField
              ref={codeField}
              label={t.joining.invitationCode}
              value={code}
              onChange={(e) => setCode(e.currentTarget.value)}
              error={invitation.error}
            />
            <Button type="submit" variant="outline" disabled={invitation.pending || !code.trim()}>
              {t.joining.seeInvitation}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
