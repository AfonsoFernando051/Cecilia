import type { Page, PublicSong, PublicSongFilter } from '@missa/api-client';
import { interfaceMessages as t } from '@missa/i18n';
import Link from 'next/link';
import { PageHeader } from '../../components/page-header';
import { LISTS_PATH, pathOf } from './list-address';
import { listTitle } from './list-title';
import { AccountInvitation, SongListFrame } from './song-list-frame';

interface SongListPageProps {
  readonly filter: PublicSongFilter;
  readonly songs: Page<PublicSong>;
}

/** Uma lista aberta, sem conta: só título, artista e tom. A cifra continua pedindo conta (RF05). */
export function SongListPage({ filter, songs }: SongListPageProps) {
  const title = listTitle(filter);
  return (
    <SongListFrame>
      <div>
        <PageHeader
          title={title}
          eyebrow={
            <Link href={LISTS_PATH} className="inline-flex min-h-11 items-center underline">
              {t.songLists.allLists}
            </Link>
          }
          description={songs.total > 0 ? t.songLists.count(songs.total) : t.songLists.empty}
        />
        {songs.items.length > 0 && (
          <ul aria-label={title} className="divide-y divide-border">
            {songs.items.map((song) => (
              <SongRow key={`${song.title}\n${song.artist}`} song={song} />
            ))}
          </ul>
        )}
        <PageLinks filter={filter} songs={songs} />
      </div>
      <AccountInvitation />
      <p className="text-sm text-muted-foreground">{t.songLists.tagging}</p>
    </SongListFrame>
  );
}

function SongRow({ song }: { readonly song: PublicSong }) {
  return (
    <li className="flex items-center justify-between gap-4 py-3">
      <div className="min-w-0 break-words">
        <p className="font-semibold">{song.title}</p>
        <p className="text-sm text-muted-foreground">{song.artist}</p>
      </div>
      <p className="shrink-0 text-sm font-semibold">{t.songLists.key(song.originalKey)}</p>
    </li>
  );
}

function PageLinks({ filter, songs }: SongListPageProps) {
  const last = Math.ceil(songs.total / songs.pageSize);
  if (last <= 1) return null;
  const linkClass = 'inline-flex min-h-11 items-center underline';
  return (
    <nav
      aria-label={t.songLists.pages}
      className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-border pt-4"
    >
      <p className="text-sm text-muted-foreground">{t.songLists.page(songs.page, last)}</p>
      <div className="flex flex-wrap gap-x-5">
        {songs.page > 1 && (
          <Link href={pathOf(filter, songs.page - 1)} className={linkClass}>
            {t.songLists.previous}
          </Link>
        )}
        {songs.page < last && (
          <Link href={pathOf(filter, songs.page + 1)} className={linkClass}>
            {t.songLists.next}
          </Link>
        )}
      </div>
    </nav>
  );
}
