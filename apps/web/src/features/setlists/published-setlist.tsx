'use client';

import { momentLabels, type SetlistRevision } from '@missa/domain';
import { SongHeading } from './setlist-item-row';
import { useSongDetails } from './use-song-details';

/** Leitura da revisão publicada (RF16). */
export function PublishedSetlist({ revision }: { revision: SetlistRevision }) {
  const lookup = useSongDetails(revision.items.map((item) => item.songId));
  return (
    <ol aria-label="Repertório" className="divided border-y border-border">
      {revision.items.map((item, index) => (
        <li key={item.itemKey} className="grid grid-cols-[2rem_minmax(0,1fr)_auto] gap-3 py-4">
          <span className="font-serif text-xl text-gold-text" aria-hidden>
            {index + 1}
          </span>
          <div className="min-w-0">
            {item.moment && <p className="moment-label">{momentLabels[item.moment]}</p>}
            <SongHeading lookup={lookup(item.songId)} songId={item.songId} />
          </div>
          <span className="self-center font-mono font-bold text-chord">{item.eventKey}</span>
        </li>
      ))}
    </ol>
  );
}
