'use client';

import { momentTitle, type SetlistRevision } from '@missa/domain';
import { SongHeading } from './setlist-item-row';
import { useMessages, useSongDetails } from '@missa/app-core';

/** Leitura da revisão publicada (RF16). */
export function PublishedSetlist({ revision }: { revision: SetlistRevision }) {
  const t = useMessages();
  const lookup = useSongDetails(revision.items.map((item) => item.songId));
  return (
    <ol aria-label={t.setlist.title} className="panel divided px-4">
      {revision.items.map((item, index) => (
        <li key={item.itemKey} className="grid grid-cols-[2rem_minmax(0,1fr)_auto] gap-3 py-4">
          <span className="text-xl text-rubric" aria-hidden>
            {index + 1}
          </span>
          <div className="min-w-0">
            {momentTitle(item, t.moments) && (
              <p className="rubric">{momentTitle(item, t.moments)}</p>
            )}
            <SongHeading lookup={lookup(item.songId)} songId={item.songId} />
          </div>
          <span className="self-center font-mono font-bold text-chord">{item.eventKey}</span>
        </li>
      ))}
    </ol>
  );
}
