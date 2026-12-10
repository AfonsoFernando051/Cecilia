import type { MinistryDetail } from '@missa/api-client';
import {
  useFormatEventDate,
  useIssueMinistryInvitation,
  useApiMode,
  useClock,
  type MinistryActions,
  useMessages,
} from '@missa/app-core';
import { invitationStatus, type InvitationStatus } from '@missa/domain';
import { useState } from 'react';
import { Badge, type BadgeTone } from '../../ui/badge';
import { Button } from '../../ui/button';
import { Panel } from '../../ui/panel';
import { SelectField } from '../../ui/select-field';
import { StatusMessage } from '../../ui/states';
import { Heading, Muted, Strong } from '../../ui/text';

import { InvitationShare } from './invitation-share';

const STATUS_TONE: Readonly<Record<InvitationStatus, BadgeTone>> = {
  valid: 'success',
  expired: 'neutral',
  revoked: 'danger',
  used: 'neutral',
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
  const { code, pending, create } = useIssueMinistryInvitation(ministryId, run);

  return (
    <>
      <Heading>{t.ministries.invitations.title}</Heading>
      {demo && <Badge label={t.common.simulated} tone="mock" />}
      <SelectField
        label={t.ministries.invitations.role}
        value={roleId}
        options={detail.roles.map((role) => ({ value: role.id, label: role.name }))}
        onChange={setRoleId}
      />
      <Button
        label={pending ? t.ministries.invitations.creating : t.ministries.invitations.create}
        disabled={pending}
        onPress={() => void create(roleId)}
      />
      {!pending && code && (
        <>
          <StatusMessage>{t.ministries.invitations.created}</StatusMessage>
          <Strong selectable testID="invitation-code">
            {code}
          </Strong>
          <InvitationShare key={code} code={code} />
        </>
      )}
      {detail.invitations.map((invitation) => {
        const status = invitationStatus(invitation, now);
        const role = detail.roles.find((r) => r.id === invitation.roleId)?.name ?? '';
        const expires = formatDate(invitation.expiresAt, LOCAL_TIMEZONE).toLowerCase();
        return (
          <Panel key={invitation.id}>
            <Strong>{t.ministries.invitations.to(role)}</Strong>
            <Muted>{t.ministries.invitations.expires(expires)}</Muted>
            <Badge label={t.ministries.invitations.status[status]} tone={STATUS_TONE[status]} />
            {status === 'valid' && (
              <Button
                label={t.ministries.invitations.revokeNamed(role, expires)}
                variant="ghost"
                onPress={() =>
                  void run(
                    (api) => api.ministries.revokeInvitation(ministryId, invitation.id),
                    t.ministries.invitations.revoked,
                  )
                }
              />
            )}
          </Panel>
        );
      })}
    </>
  );
}
