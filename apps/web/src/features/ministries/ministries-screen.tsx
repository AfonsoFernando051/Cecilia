'use client';

import Link from 'next/link';
import { PageHeader } from '../../components/page-header';
import { ErrorState, LoadingState } from '../../components/states';
import { ButtonLink } from '../../components/ui/button';
import { useActiveMinistry, useMessages } from '@missa/app-core';

export function MinistriesScreen() {
  const t = useMessages();
  const { ministries, loaded, error, retry } = useActiveMinistry();

  return (
    <>
      <PageHeader
        title={t.navigation.ministries}
        actions={<ButtonLink href="/ministries/join">{t.ministries.createOrJoin}</ButtonLink>}
      />
      {!loaded && !error && <LoadingState />}
      {!loaded && error !== null && <ErrorState error={error} onRetry={retry} />}
      {ministries.length > 0 && (
        <ul aria-label={t.ministries.mine} className="panel divided px-4">
          {ministries.map((m) => (
            <li key={m.ministry.id}>
              <Link
                href={`/ministries/${m.ministry.id}`}
                className="grid gap-0.5 py-3 no-underline"
              >
                <span className="font-semibold">{m.ministry.name}</span>
                {m.ministry.kind === 'group' && (
                  <span className="text-sm text-muted-foreground">
                    {t.ministries.roleAndMembers(m.roleName, m.memberCount)}
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
