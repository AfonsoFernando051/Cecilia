import type { MinistryDetail } from '@missa/api-client';
import { formatEventDate, useClock, type MinistryActions } from '@missa/app-core';
import { invitationStatus, type InvitationStatus } from '@missa/domain';
import { useState } from 'react';
import { Badge, type BadgeTone } from '../../ui/badge';
import { Button } from '../../ui/button';
import { Panel } from '../../ui/panel';
import { SelectField } from '../../ui/select-field';
import { StatusMessage } from '../../ui/states';
import { Heading, Muted, Strong } from '../../ui/text';

const STATUS: Readonly<Record<InvitationStatus, { label: string; tone: BadgeTone }>> = {
  valid: { label: 'Válido', tone: 'success' },
  expired: { label: 'Expirado', tone: 'neutral' },
  revoked: { label: 'Revogado', tone: 'danger' },
  used: { label: 'Utilizado', tone: 'neutral' },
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
    <>
      <Heading>Convites</Heading>
      <Badge label="Simulado" tone="mock" />
      <SelectField
        label="Papel do convite"
        value={roleId}
        options={detail.roles.map((role) => ({ value: role.id, label: role.name }))}
        onChange={setRoleId}
      />
      <Button label="Gerar convite" onPress={() => void create()} />
      {created && <StatusMessage>{`Convite criado. Código: ${created}`}</StatusMessage>}
      {detail.invitations.map((invitation) => {
        const status = invitationStatus(invitation, now);
        return (
          <Panel key={invitation.id}>
            <Strong selectable>{invitation.id}</Strong>
            <Muted>
              {detail.roles.find((role) => role.id === invitation.roleId)?.name} · vence{' '}
              {formatEventDate(invitation.expiresAt, LOCAL_TIMEZONE).toLowerCase()}
            </Muted>
            <Badge label={STATUS[status].label} tone={STATUS[status].tone} />
            {status === 'valid' && (
              <Button
                label={`Revogar convite ${invitation.id}`}
                variant="ghost"
                onPress={() =>
                  void run((api) => api.ministries.revokeInvitation(ministryId, invitation.id))
                }
              />
            )}
          </Panel>
        );
      })}
    </>
  );
}
