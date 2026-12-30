'use client';

import type { MinistryDetail } from '@missa/api-client';
import { invitationStatus, type InvitationStatus } from '@missa/domain';
import { useState } from 'react';
import { MockBadge } from '../../components/mock-badge';
import { StatusMessage } from '../../components/states';
import { Button } from '../../components/ui/button';
import { SelectField } from '../../components/ui/field';
import {
  useFormatEventDate,
  useIssueMinistryInvitation,
  type MinistryActions,
  useApiMode,
  useClock,
  useMessages,
} from '@missa/app-core';

import { InvitationShare } from './invitation-share';

const STATUS_BADGE: Readonly<Record<InvitationStatus, string>> = {
  valid: 'badge badge-success',
  expired: 'badge',
  revoked: 'badge badge-danger',
  used: 'badge',
};

const LOCAL_TIMEZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

/** Links que servem para várias pessoas, até serem revogados (RF03, BR13). */
export function InvitationsSection({
  ministryId,
  detail,
  run,
}: {
  ministryId: string;
  detail: MinistryDetail;
  run: MinistryActions;
}) {
  const t = useMessages();
  const formatDate = useFormatEventDate();
  const now = useClock()();
  const demo = useApiMode() === 'demo';
  const [roleId, setRoleId] = useState(detail.roles.at(-1)?.id ?? '');
  // Só existe nesta tela e agora: o servidor não consegue mostrar o código de novo (BR13).
  const { code, pending, create } = useIssueMinistryInvitation(ministryId, run);

  return (
    <section className="grid gap-3" aria-labelledby="invitations-title">
      <h2 id="invitations-title" className="flex flex-wrap items-center gap-2">
        {t.ministries.invitations.title} {demo && <MockBadge label={t.common.simulated} />}
      </h2>
      <div className="flex flex-wrap items-end gap-3">
        <SelectField
          label={t.ministries.invitations.role}
          value={roleId}
          disabled={pending}
          onChange={(e) => setRoleId(e.currentTarget.value)}
        >
          {detail.roles.map((role) => (
            <option key={role.id} value={role.id}>
              {role.name}
            </option>
          ))}
        </SelectField>
        <Button disabled={pending} onClick={() => void create(roleId)}>
          {pending ? t.ministries.invitations.creating : t.ministries.invitations.create}
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">{t.ministries.invitations.linkNote}</p>
      {!pending && code && (
        <StatusMessage>
          {t.ministries.invitations.createdBeforeCode}{' '}
          <code className="font-mono break-all">{code}</code>{' '}
          {t.ministries.invitations.createdAfterCode}
        </StatusMessage>
      )}
      {!pending && code && (
        <InvitationShare key={code} code={code} ministryName={detail.ministry.name} />
      )}
      <ul aria-label={t.ministries.invitations.title} className="panel divided px-4">
        {detail.invitations.map((invitation) => {
          const status = invitationStatus(invitation, now);
          const role = detail.roles.find((r) => r.id === invitation.roleId)?.name ?? '';
          const day = (iso: string) => formatDate(iso, LOCAL_TIMEZONE).toLowerCase();
          const created = day(invitation.createdAt);
          const deadline = invitation.expiresAt
            ? t.ministries.invitations.expires(day(invitation.expiresAt))
            : t.ministries.invitations.neverExpires;
          return (
            <li
              key={invitation.id}
              className="flex flex-wrap items-center justify-between gap-3 py-3"
            >
              <div className="grid gap-1">
                <span className="font-semibold">{t.ministries.invitations.to(role)}</span>
                <span className="text-sm text-muted-foreground">
                  {t.ministries.invitations.createdOn(created)} · {deadline}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className={STATUS_BADGE[status]}>
                  {t.ministries.invitations.status[status]}
                </span>
                {status === 'valid' && (
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={t.ministries.invitations.revokeNamed(role, created)}
                    onClick={() =>
                      void run(
                        (api) => api.ministries.revokeInvitation(ministryId, invitation.id),
                        t.ministries.invitations.revoked,
                      )
                    }
                  >
                    {t.ministries.invitations.revoke}{' '}
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
