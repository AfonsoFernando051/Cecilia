'use client';

import { useMessages } from '@missa/app-core';
import type { User } from '@missa/domain';
import { ShieldCheck, Users, type LucideIcon } from 'lucide-react';
import { cn } from '../../lib/utils';

/** Quem é a pessoa: a capitular, o nome, o e-mail e os papéis dela na plataforma. */
export function ProfileHeader({ user }: { readonly user: User }) {
  const t = useMessages();
  const { title, moderator, admin } = t.profile.platformRoles;
  const roles: ReadonlyArray<{ label: string; icon: LucideIcon }> = [
    ...(user.isModerator ? [{ label: moderator, icon: ShieldCheck }] : []),
    ...(user.isAdmin ? [{ label: admin, icon: Users }] : []),
  ];
  return (
    <header className="grid gap-4">
      <p className="eyebrow">{t.profile.title}</p>
      {/* No celular, os papéis ficam embaixo, com a largura toda; no computador, sob o e-mail. */}
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-3 sm:gap-x-6 sm:gap-y-2">
        <Capital name={user.displayName} besideRoles={roles.length > 0} />
        <div className="grid gap-1">
          <h1 className="text-3xl leading-tight font-extrabold tracking-tight wrap-anywhere md:text-4xl">
            {user.displayName}
          </h1>
          <p className="text-[15px] wrap-anywhere text-muted-foreground">{user.email}</p>
        </div>
        {roles.length > 0 && (
          <ul
            aria-label={title}
            className="col-span-full flex flex-wrap gap-1.5 sm:col-span-1 sm:col-start-2"
          >
            {roles.map(({ label, icon: Icon }) => (
              <li
                key={label}
                className="inline-flex h-6 items-center gap-1.5 rounded-full bg-muted px-2.5 text-xs font-semibold"
              >
                <Icon aria-hidden size={14} strokeWidth={1.75} className="text-primary" />
                {label}
              </li>
            ))}
          </ul>
        )}
      </div>
      <div aria-hidden className="staff" />
    </header>
  );
}

interface CapitalProps {
  readonly name: string;
  /** Com os papéis sob o e-mail, a capitular acompanha a altura das duas linhas. */
  readonly besideRoles: boolean;
}

/** A inicial do nome como a capitular de um missal, no lugar da foto. O nome vem ao lado. */
function Capital({ name, besideRoles }: CapitalProps) {
  const [initial = ''] = name.trim();
  return (
    <span aria-hidden className={cn('capital', besideRoles && 'sm:row-span-2')}>
      {initial.toUpperCase()}
    </span>
  );
}
