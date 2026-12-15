'use client';

import { useActiveMinistry, useMessages } from '@missa/app-core';
import { Church, Plus, UserRound } from 'lucide-react';
import Link from 'next/link';
import { useId } from 'react';
import { LoadingState } from '../../components/states';
import { LinkRow } from './link-row';

/** Os ministérios da conta e o espaço pessoal, com o papel em cada um e o que está em uso. */
export function MyMinistries() {
  const t = useMessages();
  const titleId = useId();
  const { ministries, active, loaded } = useActiveMinistry();
  if (!loaded) return <LoadingState />;
  const belongsToOne = ministries.some(({ ministry }) => ministry.kind === 'group');
  return (
    <section aria-labelledby={titleId} className="grid min-w-0 gap-3">
      <h2 id={titleId}>{t.ministries.mine}</h2>
      <ul aria-labelledby={titleId} className="panel divided overflow-hidden">
        {ministries.map(({ ministry, roleName, memberCount }) => {
          const group = ministry.kind === 'group';
          return (
            <LinkRow
              key={ministry.id}
              href={`/ministries/${ministry.id}`}
              icon={group ? Church : UserRound}
              title={ministry.name}
              detail={
                group
                  ? t.ministries.roleAndMembers(roleName, memberCount)
                  : t.ministries.personalHint
              }
              badge={ministry.id === active?.ministry.id && <InUse />}
            />
          );
        })}
        <li>
          <Link
            href="/ministries/join"
            className="flex min-h-13 items-center gap-3 px-3.5 text-sm font-semibold text-primary no-underline -outline-offset-2 hover:bg-accent"
          >
            <span aria-hidden className="grid w-9 shrink-0 place-items-center">
              <Plus size={20} strokeWidth={1.75} />
            </span>
            {belongsToOne ? t.ministries.createOrJoin : t.ministries.createOrJoinMinistry}
          </Link>
        </li>
      </ul>
    </section>
  );
}

function InUse() {
  const t = useMessages();
  return (
    <span className="shrink-0 rounded-full bg-secondary px-2.5 py-1 text-xs font-bold whitespace-nowrap text-secondary-foreground">
      {t.ministries.inUse}
    </span>
  );
}
