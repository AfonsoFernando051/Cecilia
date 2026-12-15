'use client';

import type { SongListing } from '@missa/api-client';
import { useMessages } from '@missa/app-core';
import Link from 'next/link';
import { fromLibrary } from './library-location';

/** Linha compacta de uma cifra: o tom e a versão distinguem as de mesmo nome. */
interface SongListingRowProps {
  readonly song: SongListing;
  /** O ponto da Biblioteca em que a linha aparece, para onde a música volta. */
  readonly library: string;
}

export function SongListingRow({ song, library }: SongListingRowProps) {
  const t = useMessages();
  const tags = [
    ...song.tags.moments.map((moment) => t.moments[moment]),
    ...song.tags.themes.map((theme) => t.themes[theme]),
  ];
  return (
    <li>
      <Link
        href={fromLibrary(`/songs/${song.id}`, library)}
        className="flex items-center justify-between gap-3 py-2.5 no-underline"
      >
        <span className="grid min-w-0 gap-0.5">
          <span className="font-semibold break-words">{song.title}</span>
          <span className="text-sm break-words text-muted-foreground">{song.artist}</span>
          {tags.length > 0 && <span className="rubric">{tags.join(' · ')}</span>}
        </span>
        {song.current && (
          <span className="grid shrink-0 justify-items-end gap-1">
            <span className="badge">{t.library.originalKey(song.current.originalKey)}</span>
            {song.current.revision > 1 && (
              <span className="text-xs text-muted-foreground">
                {t.library.revision(song.current.revision)}
              </span>
            )}
          </span>
        )}
      </Link>
    </li>
  );
}
