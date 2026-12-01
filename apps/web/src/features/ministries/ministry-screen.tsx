'use client';

import { PageHeader } from '../../components/page-header';
import { ErrorState, LoadingState } from '../../components/states';
import { ButtonLink } from '../../components/ui/button';
import { InvitationsSection } from './invitations-section';
import { MembersSection } from './members-section';
import { RolesSection } from './roles-section';
import { useMinistryDetail } from './use-ministry-detail';

export function MinistryScreen({ ministryId }: { ministryId: string }) {
  const { query, failure, run } = useMinistryDetail(ministryId);

  if (query.isPending) return <LoadingState label="Carregando o ministério" />;
  if (query.isError) {
    return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  }
  const detail = query.data;
  // Apenas para UX: o servidor decide o acesso em cada operação.
  const canManage = detail.myCapabilities.includes('manage_members');

  return (
    <div className="grid gap-8">
      <PageHeader
        eyebrow={detail.ministry.community}
        title={detail.ministry.name}
        actions={
          <ButtonLink href="/ministries" variant="outline">
            Meus ministérios
          </ButtonLink>
        }
      />
      {failure && (
        <p role="alert" className="notice notice-danger">
          {failure}
        </p>
      )}
      <MembersSection ministryId={ministryId} detail={detail} canManage={canManage} run={run} />
      {canManage ? (
        <>
          <RolesSection ministryId={ministryId} detail={detail} run={run} />
          <InvitationsSection ministryId={ministryId} detail={detail} run={run} />
        </>
      ) : (
        <p className="text-muted-foreground">
          Somente a coordenação gerencia membros, permissões e convites.
        </p>
      )}
    </div>
  );
}
