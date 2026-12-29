'use client';

import { songLink, useMessages } from '@missa/app-core';
import { TextField } from '../../components/ui/field';
import { ShareDestinations } from '../shared-setlists/share-destinations';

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
  const link = songLink(window.location.origin, songId);
  if (!link) return null;
  return (
    <section className="grid gap-2" aria-labelledby="song-share-title">
      <h2 id="song-share-title" className="text-lg">
        {t.title}
      </h2>
      <TextField
        label={t.linkLabel}
        value={link}
        readOnly
        onFocus={(event) => event.currentTarget.select()}
      />
      <p className="text-sm text-muted-foreground">{t.note}</p>
      <ShareDestinations link={link} message={t.message(title, artist)} copyLabel={t.copyLink} />
    </section>
  );
}
