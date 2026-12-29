import { invitationLink, useMessages } from '@missa/app-core';
import { Muted } from '../../ui/text';
import { ShareDestinations, shareOrigin } from '../shared-setlists/share-destinations';

export function InvitationShare({ code, ministryName }: { code: string; ministryName: string }) {
  const t = useMessages().ministries.invitations;
  const origin = shareOrigin();
  const link = origin && invitationLink(origin, code);
  if (!link) return null;
  return (
    <>
      <Muted selectable accessibilityLabel={t.linkLabel}>
        {link}
      </Muted>
      <ShareDestinations
        link={link}
        message={t.linkMessage(ministryName)}
        copyLabel={t.copyLink}
        shareLabel={t.shareLink}
      />
    </>
  );
}
