'use client';

import { useMessages, useSession, useUserAdministration } from '@missa/app-core';
import type { UserAdministration } from '@missa/app-core';
import { PLATFORM_ROLES, type User } from '@missa/domain';
import { useState, type FormEvent } from 'react';
import { PageHeader } from '../../components/page-header';
import { EmptyState, ErrorState, LoadingState, StatusMessage } from '../../components/states';
import { Button } from '../../components/ui/button';
import { TextField } from '../../components/ui/field';
import { AdminOnly } from './admin-only';
import { LinkFillPanel } from './link-fill-panel';
import { SignupNoticesPanel } from './signup-notices-panel';
import { RoleButton } from './role-button';

/** Busca de contas e papéis globais, só para quem administra a plataforma (BR24). */
export function UsersScreen() {
  const t = useMessages();
  return (
    <>
      <PageHeader title={t.navigation.users} description={t.administration.description} />
      <AdminOnly>
        <div className="grid max-w-3xl gap-8">
          <SignupNoticesPanel />
          <LinkFillPanel />
          <Accounts />
        </div>
      </AdminOnly>
    </>
  );
}

function Accounts() {
  const t = useMessages();
  const panel = useUserAdministration();
  const [text, setText] = useState('');

  const submit = (event: FormEvent) => {
    event.preventDefault();
    panel.search(text);
  };

  return (
    <div className="grid gap-4">
      <form role="search" className="flex flex-wrap items-end gap-2" onSubmit={submit}>
        <div className="grid min-w-60 flex-1">
          <TextField
            label={t.administration.searchLabel}
            type="search"
            maxLength={200}
            value={text}
            onChange={(e) => setText(e.currentTarget.value)}
          />
        </div>
        <Button type="submit">{t.administration.search}</Button>
      </form>
      {panel.failure && (
        <p role="alert" className="notice notice-danger">
          {panel.failure}
        </p>
      )}
      {panel.notice && <StatusMessage>{panel.notice}</StatusMessage>}
      <Results panel={panel} />
    </div>
  );
}

function Results({ panel }: { panel: UserAdministration }) {
  const t = useMessages();
  const { users, page, pageCount, setPage } = panel;
  if (users.isPending) return <LoadingState label={t.administration.loading} />;
  if (users.isError) {
    return <ErrorState error={users.error} onRetry={() => void users.refetch()} />;
  }
  if (users.data.items.length === 0) {
    return <EmptyState title={t.administration.noneTitle} message={t.administration.noneMessage} />;
  }
  return (
    <>
      <ul aria-label={t.administration.results} className="panel divided px-4">
        {users.data.items.map((user) => (
          <AccountRow key={user.id} user={user} panel={panel} />
        ))}
      </ul>
      {pageCount > 1 && (
        <nav aria-label={t.library.pages} className="flex items-center justify-between gap-3">
          <Button variant="outline" disabled={page === 1} onClick={() => setPage(page - 1)}>
            {t.library.previousPage}
          </Button>
          <span className="text-sm text-muted-foreground">{t.library.pageOf(page, pageCount)}</span>
          <Button variant="outline" disabled={page >= pageCount} onClick={() => setPage(page + 1)}>
            {t.library.nextPage}
          </Button>
        </nav>
      )}
    </>
  );
}

function AccountRow({ user, panel }: { user: User; panel: UserAdministration }) {
  const t = useMessages();
  const own = useSession().user?.id === user.id;
  const roles = PLATFORM_ROLES.filter((role) =>
    role === 'admin' ? user.isAdmin : user.isModerator,
  ).map((role) => t.administration.roles[role]);

  return (
    <li className="grid gap-2 py-3">
      <div className="grid gap-0.5">
        <p className="flex flex-wrap items-baseline gap-x-2">
          <span className="font-semibold">{user.displayName}</span>
          {own && <span className="text-sm text-muted-foreground">{t.administration.you}</span>}
        </p>
        <p className="text-sm text-muted-foreground [overflow-wrap:anywhere]">{user.email}</p>
        <p className="text-sm">{roles.join(' · ') || t.administration.noRole}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {PLATFORM_ROLES.map((role) => (
          <RoleButton
            key={role}
            user={user}
            role={role}
            own={own}
            disabled={panel.pending}
            onChange={(granted) => void panel.setRole(user, role, granted)}
          />
        ))}
      </div>
    </li>
  );
}
