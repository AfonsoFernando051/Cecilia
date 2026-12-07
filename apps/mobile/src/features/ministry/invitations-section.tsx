import type { MinistryDetail } from '@missa/api-client';
import { useFormatEventDate, useApiMode, useClock, type MinistryActions } from '@missa/app-core';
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
    <>
      <Heading>Convites</Heading>
      {demo && <Badge label="Simulado" tone="mock" />}
      <SelectField
        label="Papel do convite"
        value={roleId}
        options={detail.roles.map((role) => ({ value: role.id, label: role.name }))}
        onChange={setRoleId}
      />
      <Button label="Gerar convite" onPress={() => void create()} />
      {code && (
        <>
          <StatusMessage>
            Convite criado. Compartilhe o código agora: ele não será mostrado de novo.
          </StatusMessage>
          <Strong selectable testID="invitation-code">
            {code}
          </Strong>
        </>
      )}
      {detail.invitations.map((invitation) => {
        const status = invitationStatus(invitation, now);
        const role = detail.roles.find((r) => r.id === invitation.roleId)?.name;
        const expires = formatDate(invitation.expiresAt, LOCAL_TIMEZONE).toLowerCase();
        return (
          <Panel key={invitation.id}>
            <Strong>Convite para {role}</Strong>
            <Muted>vence {expires}</Muted>
            <Badge label={STATUS[status].label} tone={STATUS[status].tone} />
            {status === 'valid' && (
              <Button
                label={`Revogar convite para ${role}, vence ${expires}`}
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
