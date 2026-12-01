import { useMinistryDetail } from '@missa/app-core';
import { useRouter } from 'expo-router';
import { useTheme } from '../../theme/theme';
import { Button } from '../../ui/button';
import { Screen } from '../../ui/screen';
import { ErrorState, LoadingState } from '../../ui/states';
import { Body, Muted } from '../../ui/text';
import { InvitationsSection } from './invitations-section';
import { MembersSection } from './members-section';
import { MinistryScope, type MinistryScopeValue } from './ministry-scope';
import { RolesSection } from './roles-section';

/** Aba do ministério selecionado; a troca de ministério fica no Início. */
export function MinistryScreen() {
  return (
    <MinistryScope title="Ministério">{(scope) => <MinistryContent {...scope} />}</MinistryScope>
  );
}

function MinistryContent({ ministry }: MinistryScopeValue) {
  const router = useRouter();
  const { colors } = useTheme();
  const ministryId = ministry.ministry.id;
  const { query, failure, run } = useMinistryDetail(ministryId);
  const detail = query.data;
  // Apenas para UX: o servidor decide o acesso em cada operação.
  const canManage = detail?.myCapabilities.includes('manage_members') ?? false;

  return (
    <Screen title={ministry.ministry.name} eyebrow={ministry.ministry.community}>
      {query.isPending && <LoadingState label="Carregando o ministério" />}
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
            <Muted>Somente a coordenação gerencia membros, permissões e convites.</Muted>
          )}
        </>
      )}
      <Button
        label="Criar ou entrar em outro"
        variant="outline"
        onPress={() => router.push('/join')}
      />
    </Screen>
  );
}
