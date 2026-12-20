'use client';

import type { InvitationPreview } from '@missa/api-client';
import { useMessages } from '@missa/app-core';
import { Button } from '../../components/ui/button';

/** O convite aberto: qual é o ministério, com que papel, e a pessoa decide se entra (BR49). */
export function InvitationDecision({
  preview,
  pending,
  error,
  onJoin,
  onDismiss,
}: {
  preview: InvitationPreview;
  pending: boolean;
  error: string | null;
  onJoin: () => void;
  onDismiss: () => void;
}) {
  const t = useMessages().joining;
  const { ministry, roleName, alreadyMember } = preview;
  return (
    <div className="grid gap-4">
      <div role="status" className="grid gap-1">
        <p className="text-lg font-semibold break-words">
          {alreadyMember ? t.alreadyMember(ministry.name) : t.invitedTo(ministry.name)}
        </p>
        {!alreadyMember && <p className="text-muted-foreground">{t.invitedAs(roleName)}</p>}
      </div>
      {error && (
        <p role="alert" className="notice notice-danger">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <Button disabled={pending} onClick={onJoin}>
          {alreadyMember ? t.openMinistry : pending ? t.joiningMinistry : t.joinMinistry}
        </Button>
        {!alreadyMember && (
          <Button variant="outline" disabled={pending} onClick={onDismiss}>
            {t.notNow}
          </Button>
        )}
      </div>
    </div>
  );
}
