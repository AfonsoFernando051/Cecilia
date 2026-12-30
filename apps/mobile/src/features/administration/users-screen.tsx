import { useMessages, useSession, useUserAdministration } from '@missa/app-core';
import type { UserAdministration } from '@missa/app-core';
import { PLATFORM_ROLES, type User } from '@missa/domain';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Button } from '../../ui/button';
import { Panel } from '../../ui/panel';
import { Screen } from '../../ui/screen';
import { AlertMessage, EmptyState, ErrorState, LoadingState, StatusMessage } from '../../ui/states';
import { Body, Muted, Strong } from '../../ui/text';
import { TextField } from '../../ui/text-field';
import { AdminOnly } from './admin-only';
import { LinkFillPanel } from './link-fill-panel';
import { SignupNoticesPanel } from './signup-notices-panel';
import { RoleButton } from './role-button';

/** Busca de contas e papéis globais, só para quem administra a plataforma (BR24). */
export function UsersScreen() {
  const t = useMessages();
  const router = useRouter();
  // Sem aba própria, chega-se aqui pelo Perfil: o caminho de volta leva a ele.
  return (
    <Screen title={t.navigation.users} back onBack={() => router.navigate('/profile')}>
      <Muted>{t.administration.description}</Muted>
      <AdminOnly>
        <SignupNoticesPanel />
        <LinkFillPanel />
        <Accounts />
      </AdminOnly>
    </Screen>
  );
}

function Accounts() {
  const t = useMessages();
  const panel = useUserAdministration();
  const [text, setText] = useState('');
  const search = () => panel.search(text);

  return (
    <>
      <TextField
        label={t.administration.searchLabel}
        value={text}
        onChangeText={setText}
        maxLength={200}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        onSubmitEditing={search}
      />
      <Button label={t.administration.search} onPress={search} />
      {panel.failure && <AlertMessage>{panel.failure}</AlertMessage>}
      {panel.notice && <StatusMessage>{panel.notice}</StatusMessage>}
      <Results panel={panel} />
    </>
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
      {users.data.items.map((user) => (
        <Account key={user.id} user={user} panel={panel} />
      ))}
      {pageCount > 1 && (
        <>
          <Muted>{t.library.pageOf(page, pageCount)}</Muted>
          <Button
            label={t.library.previousPage}
            variant="outline"
            disabled={page === 1}
            onPress={() => setPage(page - 1)}
          />
          <Button
            label={t.library.nextPage}
            variant="outline"
            disabled={page >= pageCount}
            onPress={() => setPage(page + 1)}
          />
        </>
      )}
    </>
  );
}

function Account({ user, panel }: { user: User; panel: UserAdministration }) {
  const t = useMessages();
  const own = useSession().user?.id === user.id;
  const roles = PLATFORM_ROLES.filter((role) =>
    role === 'admin' ? user.isAdmin : user.isModerator,
  ).map((role) => t.administration.roles[role]);

  return (
    <Panel>
      <Strong>{own ? `${user.displayName} (${t.administration.you})` : user.displayName}</Strong>
      <Muted>{user.email}</Muted>
      <Body>{roles.join(' · ') || t.administration.noRole}</Body>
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
    </Panel>
  );
}
