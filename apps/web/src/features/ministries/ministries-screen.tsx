'use client';

import Link from 'next/link';
import { PageHeader } from '../../components/page-header';
import { ErrorState, LoadingState } from '../../components/states';
import { ButtonLink } from '../../components/ui/button';
import { useActiveMinistry } from './active-ministry';

export function MinistriesScreen() {
  const { ministries, loaded, error, retry } = useActiveMinistry();

  return (
    <>
      <PageHeader
        title="Ministérios"
        actions={<ButtonLink href="/onboarding">Criar ou entrar em outro</ButtonLink>}
      />
      {!loaded && !error && <LoadingState />}
      {!loaded && error !== null && <ErrorState error={error} onRetry={retry} />}
      {ministries.length > 0 && (
        <ul aria-label="Meus ministérios" className="panel divided px-4">
          {ministries.map((m) => (
            <li key={m.ministry.id}>
              <Link
                href={`/ministries/${m.ministry.id}`}
                className="grid gap-0.5 py-3 no-underline"
              >
                <span className="font-semibold">{m.ministry.name}</span>
                <span className="text-sm text-muted-foreground">
                  {m.ministry.community} · {m.roleName} · {m.memberCount} membros
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
