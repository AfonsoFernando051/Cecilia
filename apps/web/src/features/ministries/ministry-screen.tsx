'use client';

import { PageHeader } from '../../components/page-header';
import { ErrorState, LoadingState, StatusMessage } from '../../components/states';
import { ButtonLink } from '../../components/ui/button';
import { InvitationsSection } from './invitations-section';
import { LeaveMinistryButton } from './leave-ministry-dialog';
import { MembersSection } from './members-section';
import { RolesSection } from './roles-section';
import { useMinistryDetail, useMessages } from '@missa/app-core';

export function MinistryScreen({ ministryId }: { ministryId: string }) {
  const t = useMessages();
  const { query, failure, notice, run } = useMinistryDetail(ministryId);

  if (query.isPending) return <LoadingState label={t.ministries.loading} />;
  if (query.isError) {
    return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  }
  const detail = query.data;
  if (detail.ministry.kind === 'personal') return <PersonalSpace name={detail.ministry.name} />;
  // Apenas para UX: o servidor decide o acesso em cada operação.
  const canManage = detail.myCapabilities.includes('manage_members');

  return (
    <div className="grid gap-8">
      <PageHeader
        title={detail.ministry.name}
        actions={
          <ButtonLink href="/ministries" variant="outline">
            {t.ministries.mine}
          </ButtonLink>
        }
      />
      {failure && (
        <p role="alert" className="notice notice-danger">
          {failure}
        </p>
      )}
      {notice && (
        <div className="sticky top-2 z-10 rounded-lg border bg-card px-4 py-3">
          <StatusMessage>{notice}</StatusMessage>
        </div>
      )}
      <MembersSection ministryId={ministryId} detail={detail} canManage={canManage} run={run} />
      {canManage ? (
        <>
          <RolesSection ministryId={ministryId} detail={detail} run={run} />
          <InvitationsSection key={ministryId} ministryId={ministryId} detail={detail} run={run} />
        </>
      ) : (
        <p className="text-muted-foreground">{t.ministries.onlyCoordination}</p>
      )}
      <LeaveMinistryButton ministryId={ministryId} />
    </div>
  );
}

/** Sem membros nem convites: só o caminho para um ministério (ADR-028). */
function PersonalSpace({ name }: { name: string }) {
  const t = useMessages();
  return (
    <div className="grid justify-items-start gap-4">
      <PageHeader title={name} />
      <p className="text-muted-foreground">{t.ministries.personalExplanation}</p>
      <ButtonLink href="/ministries/join" variant="outline">
        {t.ministries.createOrJoinMinistry}
      </ButtonLink>
    </div>
  );
}
