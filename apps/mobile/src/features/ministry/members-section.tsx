import { useClock, useMessages } from '@missa/app-core';
import { hasValidInvitation } from '@missa/domain';
import type { MinistryDetail } from '@missa/api-client';
import type { MinistryActions } from '@missa/app-core';
import { Panel } from '../../ui/panel';
import { ConfirmButton } from '../../ui/confirm-dialog';
import { SelectField } from '../../ui/select-field';
import { Heading, Muted, Strong } from '../../ui/text';

interface MembersSectionProps {
  readonly ministryId: string;
  readonly detail: MinistryDetail;
  readonly canManage: boolean;
  readonly run: MinistryActions;
}

export function MembersSection({ ministryId, detail, canManage, run }: MembersSectionProps) {
  const t = useMessages();
  // Remover alguém não encerra os links de convite (BR13).
  const linksStillWork = hasValidInvitation(detail.invitations, useClock()());
  const roles = detail.roles.map((role) => ({ value: role.id, label: role.name }));
  return (
    <>
      <Heading>{t.ministries.members}</Heading>
      {detail.members
        .filter((member) => member.status === 'active')
        .map((member) => (
          <Panel key={member.id}>
            <Strong>{member.displayName}</Strong>
            {canManage ? (
              <>
                <SelectField
                  label={t.ministries.roleOf(member.displayName)}
                  value={member.roleId}
                  options={roles}
                  onChange={(roleId) =>
                    void run(
                      (api) =>
                        api.ministries.applyChange(ministryId, {
                          kind: 'assign-role',
                          memberId: member.id,
                          roleId,
                        }),
                      t.ministries.roleUpdated,
                    )
                  }
                />
                <ConfirmButton
                  label={t.ministries.removeNamed(member.displayName)}
                  variant="ghost"
                  title={t.ministries.removeMember}
                  message={[
                    t.ministries.losesAccess(member.displayName),
                    ...(linksStillWork ? [t.ministries.linksStillWork] : []),
                  ].join(' ')}
                  confirmLabel={t.ministries.removeMember}
                  confirmVariant="destructive"
                  onConfirm={() =>
                    void run(
                      (api) =>
                        api.ministries.applyChange(ministryId, {
                          kind: 'revoke-member',
                          memberId: member.id,
                        }),
                      t.ministries.memberRemoved,
                    )
                  }
                />
              </>
            ) : (
              <Muted>{detail.roles.find((role) => role.id === member.roleId)?.name}</Muted>
            )}
          </Panel>
        ))}
    </>
  );
}
