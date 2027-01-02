import { useMinistryDetail, useMessages } from '@missa/app-core';
import { useRouter } from 'expo-router';
import { useTheme } from '../../theme/theme';
import { Button } from '../../ui/button';
import { Screen, useScreenNotice } from '../../ui/screen';
import { ErrorState, LoadingState } from '../../ui/states';
import { Body, Muted } from '../../ui/text';
import { InvitationsSection } from './invitations-section';
import { LeaveMinistry } from './leave-ministry';
import { MembersSection } from './members-section';
import { MinistryScope, type MinistryScopeValue } from './ministry-scope';
import { RolesSection } from './roles-section';

/** Aba do ministério selecionado; a troca de ministério fica no Início. */
export function MinistryScreen() {
  const t = useMessages();
  return (
    <MinistryScope title={t.ministries.one}>
      {(scope) =>
        scope.ministry.ministry.kind === 'personal' ? (
          <PersonalSpace name={scope.ministry.ministry.name} />
        ) : (
          <MinistryContent key={scope.ministry.ministry.id} {...scope} />
        )
      }
    </MinistryScope>
  );
}

/** Sem membros nem convites: só o caminho para um ministério (ADR-028). */
function PersonalSpace({ name }: { name: string }) {
  const t = useMessages();
  const router = useRouter();
  return (
    <Screen title={name}>
      <Muted>{t.ministries.personalExplanation}</Muted>
      <Button
        label={t.ministries.createOrJoinMinistry}
        variant="outline"
        onPress={() => router.push('/join')}
      />
    </Screen>
  );
}

function MinistryContent({ ministry }: MinistryScopeValue) {
  const t = useMessages();
  const router = useRouter();
  const { colors } = useTheme();
  const ministryId = ministry.ministry.id;
  const { query, failure, notice, run } = useMinistryDetail(ministryId);
  const detail = query.data;
  // Apenas para UX: o servidor decide o acesso em cada operação.
  const canManage = detail?.myCapabilities.includes('manage_members') ?? false;

  return (
    <Screen title={ministry.ministry.name}>
      <MinistryNotice notice={notice} />
      {query.isPending && <LoadingState label={t.ministries.loading} />}
      {query.isError && <ErrorState error={query.error} onRetry={() => void query.refetch()} />}
      {failure && (
        <Body accessibilityRole="alert" style={{ color: colors.destructive }}>
          {failure}
        </Body>
      )}
      {detail && (
        <>
          <MembersSection ministryId={ministryId} detail={detail} canManage={canManage} run={run} />
          {canManage ? (
            <>
              <RolesSection ministryId={ministryId} detail={detail} run={run} />
              <InvitationsSection
                key={ministryId}
                ministryId={ministryId}
                detail={detail}
                run={run}
              />
            </>
          ) : (
            <Muted>{t.ministries.onlyCoordination}</Muted>
          )}
        </>
      )}
      <Button
        label={t.ministries.createOrJoin}
        variant="outline"
        onPress={() => router.push('/join')}
      />
      {detail && <LeaveMinistry ministryId={ministryId} />}
    </Screen>
  );
}

function MinistryNotice({ notice }: { notice: string | null }) {
  useScreenNotice(notice);
  return null;
}
