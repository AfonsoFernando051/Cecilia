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

/** Convites de uso único com prazo (RF03, BR13). */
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
  const [code, setCode] = useState<string | null>(null);

  const create = async () => {
    const issued = await run((api) => api.ministries.createInvitation(ministryId, roleId));
    if (issued) setCode(issued.code);
  };

  return (
    <section className="grid gap-3" aria-labelledby="invitations-title">
      <h2 id="invitations-title" className="flex flex-wrap items-center gap-2">
        {t.ministries.invitations.title} {demo && <MockBadge label={t.common.simulated} />}
      </h2>
      <div className="flex flex-wrap items-end gap-3">
        <SelectField
          label={t.ministries.invitations.role}
          value={roleId}
          onChange={(e) => setRoleId(e.currentTarget.value)}
        >
          {detail.roles.map((role) => (
            <option key={role.id} value={role.id}>
              {role.name}
            </option>
          ))}
        </SelectField>
        <Button onClick={() => void create()}>{t.ministries.invitations.create}</Button>
      </div>
      {code && (
        <StatusMessage>
          {t.ministries.invitations.createdBeforeCode}{' '}
          <code className="font-mono break-all">{code}</code>{' '}
          {t.ministries.invitations.createdAfterCode}
        </StatusMessage>
      )}
      {code && <InvitationShare key={code} code={code} />}
      <ul aria-label={t.ministries.invitations.title} className="panel divided px-4">
        {detail.invitations.map((invitation) => {
          const status = invitationStatus(invitation, now);
          const role = detail.roles.find((r) => r.id === invitation.roleId)?.name ?? '';
          const expires = formatDate(invitation.expiresAt, LOCAL_TIMEZONE).toLowerCase();
          return (
            <li
              key={invitation.id}
              className="flex flex-wrap items-center justify-between gap-3 py-3"
            >
              <div className="grid gap-1">
                <span className="font-semibold">{t.ministries.invitations.to(role)}</span>
                <span className="text-sm text-muted-foreground">
                  {t.ministries.invitations.expires(expires)}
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
                    aria-label={t.ministries.invitations.revokeNamed(role, expires)}
                    onClick={() =>
                      void run((api) => api.ministries.revokeInvitation(ministryId, invitation.id))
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
