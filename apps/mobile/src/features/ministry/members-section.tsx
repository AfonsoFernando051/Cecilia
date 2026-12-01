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
  const roles = detail.roles.map((role) => ({ value: role.id, label: role.name }));
  return (
    <>
      <Heading>Membros</Heading>
      {detail.members
        .filter((member) => member.status === 'active')
        .map((member) => (
          <Panel key={member.id}>
            <Strong>{member.displayName}</Strong>
            {canManage ? (
              <>
                <SelectField
                  label={`Papel de ${member.displayName}`}
                  value={member.roleId}
                  options={roles}
                  onChange={(roleId) =>
                    void run((api) =>
                      api.ministries.applyChange(ministryId, {
                        kind: 'assign-role',
                        memberId: member.id,
                        roleId,
                      }),
                    )
                  }
                />
                <ConfirmButton
                  label={`Remover ${member.displayName}`}
                  variant="ghost"
                  title="Remover membro"
                  message={`${member.displayName} perde o acesso aos eventos e repertórios deste ministério.`}
                  confirmLabel="Remover membro"
                  confirmVariant="destructive"
                  onConfirm={() =>
                    void run((api) =>
                      api.ministries.applyChange(ministryId, {
                        kind: 'revoke-member',
                        memberId: member.id,
                      }),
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
