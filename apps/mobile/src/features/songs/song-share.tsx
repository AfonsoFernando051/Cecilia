import { songLink, useMessages } from '@missa/app-core';
import { Heading, Muted } from '../../ui/text';
import { ShareDestinations, shareOrigin } from '../shared-setlists/share-destinations';

export function SongShare({
  songId,
  title,
  artist,
}: {
  songId: string;
  title: string;
  artist: string;
}) {
  const t = useMessages().song.share;
  const origin = shareOrigin();
  const link = origin && songLink(origin, songId);
  if (!link) return null;
  return (
    <>
      <Heading>{t.title}</Heading>
      <Muted selectable accessibilityLabel={t.linkLabel}>
        {link}
      </Muted>
      <Muted>{t.note}</Muted>
      <ShareDestinations
        link={link}
        message={t.message(title, artist)}
        copyLabel={t.copyLink}
        shareLabel={t.shareLink}
      />
    </>
  );
}
