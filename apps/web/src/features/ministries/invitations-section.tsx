'use client';

import type { MinistryDetail } from '@missa/api-client';
import { invitationStatus, type InvitationStatus } from '@missa/domain';
import { useState } from 'react';
import { MockBadge } from '../../components/mock-badge';
import { StatusMessage } from '../../components/states';
import { Button } from '../../components/ui/button';
import { SelectField } from '../../components/ui/field';
import { useClock } from '../../providers/clock';
import { formatEventDate } from '../events/event-format';
import type { MinistryActions } from './use-ministry-detail';

const STATUS: Readonly<Record<InvitationStatus, { label: string; badge: string }>> = {
  valid: { label: 'Válido', badge: 'badge badge-success' },
  expired: { label: 'Expirado', badge: 'badge' },
  revoked: { label: 'Revogado', badge: 'badge badge-danger' },
  used: { label: 'Utilizado', badge: 'badge' },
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
  const now = useClock()();
  const [roleId, setRoleId] = useState(detail.roles.at(-1)?.id ?? '');
  const [created, setCreated] = useState<string | null>(null);

  const create = async () => {
    const invitation = await run((api) => api.ministries.createInvitation(ministryId, roleId));
    if (invitation) setCreated(invitation.id);
  };

  return (
    <section className="grid gap-3" aria-labelledby="invitations-title">
      <h2 id="invitations-title" className="flex flex-wrap items-center gap-2">
        Convites <MockBadge label="Simulado" />
      </h2>
      <div className="flex flex-wrap items-end gap-3">
        <SelectField
          label="Papel do convite"
          value={roleId}
          onChange={(e) => setRoleId(e.currentTarget.value)}
        >
          {detail.roles.map((role) => (
            <option key={role.id} value={role.id}>
              {role.name}
            </option>
          ))}
        </SelectField>
        <Button onClick={() => void create()}>Gerar convite</Button>
      </div>
      {created && (
        <StatusMessage>
          Convite criado. Compartilhe o código <code className="font-mono">{created}</code>.
        </StatusMessage>
      )}
      <ul aria-label="Convites" className="panel divided px-4">
        {detail.invitations.map((invitation) => {
          const status = invitationStatus(invitation, now);
          return (
            <li
              key={invitation.id}
              className="flex flex-wrap items-center justify-between gap-3 py-3"
            >
              <div className="grid gap-1">
                <code className="font-mono text-sm break-all">{invitation.id}</code>
                <span className="text-sm text-muted-foreground">
                  {detail.roles.find((r) => r.id === invitation.roleId)?.name} · vence{' '}
                  {formatEventDate(invitation.expiresAt, LOCAL_TIMEZONE).toLowerCase()}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className={STATUS[status].badge}>{STATUS[status].label}</span>
                {status === 'valid' && (
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Revogar convite ${invitation.id}`}
                    onClick={() =>
                      void run((api) => api.ministries.revokeInvitation(ministryId, invitation.id))
                    }
                  >
                    Revogar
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
