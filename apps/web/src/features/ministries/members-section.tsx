'use client';

import type { MinistryDetail } from '@missa/api-client';
import { useState } from 'react';
import { Button } from '../../components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '../../components/ui/dialog';
import type { Member } from '@missa/domain';
import type { MinistryActions } from './use-ministry-detail';

interface MembersSectionProps {
  readonly ministryId: string;
  readonly detail: MinistryDetail;
  readonly canManage: boolean;
  readonly run: MinistryActions;
}

function RemoveMember({ member, onConfirm }: { member: Member; onConfirm: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" aria-label={`Remover ${member.displayName}`}>
          Remover
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle className="text-xl">Remover membro</DialogTitle>
        <DialogDescription>
          {member.displayName} perde o acesso aos eventos e repertórios deste ministério.
        </DialogDescription>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="destructive"
            onClick={() => {
              setOpen(false);
              onConfirm();
            }}
          >
            Remover membro
          </Button>
          <DialogClose asChild>
            <Button variant="outline">Voltar</Button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function MembersSection({ ministryId, detail, canManage, run }: MembersSectionProps) {
  const active = detail.members.filter((member) => member.status === 'active');
  const roleName = (roleId: string) => detail.roles.find((r) => r.id === roleId)?.name ?? '';

  return (
    <section className="grid gap-3" aria-labelledby="members-title">
      <h2 id="members-title">Membros</h2>
      <ul aria-label="Membros" className="panel divided px-4">
        {active.map((member) => (
          <li key={member.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <span className="font-semibold">{member.displayName}</span>
            {canManage ? (
              <div className="flex items-center gap-2">
                <select
                  aria-label={`Papel de ${member.displayName}`}
                  value={member.roleId}
                  onChange={(e) => {
                    const roleId = e.currentTarget.value;
                    void run((api) =>
                      api.ministries.applyChange(ministryId, {
                        kind: 'assign-role',
                        memberId: member.id,
                        roleId,
                      }),
                    );
                  }}
                >
                  {detail.roles.map((role) => (
                    <option key={role.id} value={role.id}>
                      {role.name}
                    </option>
                  ))}
                </select>
                <RemoveMember
                  member={member}
                  onConfirm={() =>
                    void run((api) =>
                      api.ministries.applyChange(ministryId, {
                        kind: 'revoke-member',
                        memberId: member.id,
                      }),
                    )
                  }
                />
              </div>
            ) : (
              <span className="text-muted-foreground">{roleName(member.roleId)}</span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
