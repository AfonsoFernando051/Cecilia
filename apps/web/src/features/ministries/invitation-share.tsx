'use client';

import { invitationLink, useMessages } from '@missa/app-core';
import { TextField } from '../../components/ui/field';
import { ShareDestinations } from '../shared-setlists/share-destinations';

export function InvitationShare({ code, ministryName }: { code: string; ministryName: string }) {
  const t = useMessages().ministries.invitations;
  const link = invitationLink(window.location.origin, code);
  if (!link) return null;
  return (
    <div className="grid gap-2">
      <TextField
        label={t.linkLabel}
        value={link}
        readOnly
        onFocus={(event) => event.currentTarget.select()}
      />
      <ShareDestinations link={link} message={t.linkMessage(ministryName)} copyLabel={t.copyLink} />
    </div>
  );
}
