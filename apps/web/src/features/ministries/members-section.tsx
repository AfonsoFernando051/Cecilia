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
import { hasValidInvitation, type Member } from '@missa/domain';
import { type MinistryActions, useClock, useMessages } from '@missa/app-core';

interface MembersSectionProps {
  readonly ministryId: string;
  readonly detail: MinistryDetail;
  readonly canManage: boolean;
  readonly run: MinistryActions;
}

function RemoveMember({
  member,
  linksStillWork,
  onConfirm,
}: {
  member: Member;
  /** Algum link de convite ainda vale, e remover não o encerra (BR13). */
  linksStillWork: boolean;
  onConfirm: () => void;
}) {
  const t = useMessages();
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" aria-label={t.ministries.removeNamed(member.displayName)}>
          {t.ministries.remove}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle className="text-xl">{t.ministries.removeMember}</DialogTitle>
        <DialogDescription>{t.ministries.losesAccess(member.displayName)}</DialogDescription>
        {linksStillWork && <p className="notice notice-warning">{t.ministries.linksStillWork}</p>}
        <div className="flex flex-wrap gap-2">
          <Button
            variant="destructive"
            onClick={() => {
              setOpen(false);
              onConfirm();
            }}
          >
            {t.ministries.removeMember}
          </Button>
          <DialogClose asChild>
            <Button variant="outline">{t.common.back}</Button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function MembersSection({ ministryId, detail, canManage, run }: MembersSectionProps) {
  const t = useMessages();
  const linksStillWork = hasValidInvitation(detail.invitations, useClock()());
  const active = detail.members.filter((member) => member.status === 'active');
  const roleName = (roleId: string) => detail.roles.find((r) => r.id === roleId)?.name ?? '';

  return (
    <section className="grid gap-3" aria-labelledby="members-title">
      <h2 id="members-title">{t.ministries.members}</h2>
      <ul aria-label={t.ministries.members} className="panel divided px-4">
        {active.map((member) => (
          <li key={member.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <span className="font-semibold">{member.displayName}</span>
            {canManage ? (
              <div className="flex items-center gap-2">
                <select
                  aria-label={t.ministries.roleOf(member.displayName)}
                  value={member.roleId}
                  onChange={(e) => {
                    const roleId = e.currentTarget.value;
                    void run(
                      (api) =>
                        api.ministries.applyChange(ministryId, {
                          kind: 'assign-role',
                          memberId: member.id,
                          roleId,
                        }),
                      t.ministries.roleUpdated,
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
                  linksStillWork={linksStillWork}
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
