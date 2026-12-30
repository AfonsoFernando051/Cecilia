'use client';

import type { SongListing } from '@missa/api-client';
import { useMessages } from '@missa/app-core';
import type { SongTheme } from '@missa/domain';
import Link from 'next/link';
import { cn } from '../../lib/utils';
import { fromLibrary } from './library-location';
import { THEME_ICONS } from './theme-icons';

/** Linha compacta de uma cifra: o tom e a versão distinguem as de mesmo nome. */
interface SongListingRowProps {
  readonly song: SongListing;
  /** O ponto da Biblioteca em que a linha aparece, para onde a música volta. */
  readonly library: string;
}

/**
 * Momento em rubrica e categoria em selo: são marcas diferentes (BR23). O tom vem na fonte e na
 * cor das cifras.
 */
export function SongListingRow({ song, library }: SongListingRowProps) {
  const t = useMessages();
  const moments = song.tags.moments.map((moment) => t.moments[moment]);
  const tagged = song.versionOf || moments.length > 0 || song.tags.themes.length > 0;
  return (
    <li>
      <Link
        href={fromLibrary(`/songs/${song.id}`, library)}
        className="flex items-center justify-between gap-4 py-3.5 no-underline"
      >
        <span className="grid min-w-0 gap-0.5">
          <span className="font-bold break-words">{song.title}</span>
          <span className="text-sm break-words text-muted-foreground">{song.artist}</span>
          {tagged && (
            <span className="mt-1 flex flex-wrap items-center gap-1.5">
              {song.versionOf && (
                <span className="badge">{t.versions.badges[song.versionOf.kind]}</span>
              )}
              {moments.length > 0 && <span className="rubric me-0.5">{moments.join(' · ')}</span>}
              {song.tags.themes.map((theme) => (
                <ThemeSeal key={theme} theme={theme} />
              ))}
              {song.tags.genres.length > 0 && (
                <span className="text-xs font-semibold text-muted-foreground">
                  {song.tags.genres.map((genre) => t.genres[genre]).join(' · ')}
                </span>
              )}
            </span>
          )}
        </span>
        {song.current && (
          <KeyTile songKey={song.current.originalKey} revision={song.current.revision} />
        )}
      </Link>
    </li>
  );
}

function ThemeSeal({ theme }: { theme: SongTheme }) {
  const t = useMessages();
  const Icon = THEME_ICONS[theme];
  return (
    <span className="inline-flex h-6 items-center gap-1.5 rounded-full bg-muted px-2.5 text-xs font-semibold">
      <Icon
        aria-hidden
        size={14}
        strokeWidth={1.75}
        className={cn(
          'shrink-0',
          theme === 'fellowship' ? 'text-muted-foreground' : 'text-primary',
        )}
      />
      {t.themes[theme]}
    </span>
  );
}

/** O leitor de tela ouve "Tom E"; a tela mostra o tom grande, como um acorde da cifra. */
function KeyTile({ songKey, revision }: { songKey: string; revision: number }) {
  const t = useMessages();
  return (
    <span className="grid shrink-0 justify-items-center gap-1">
      <span className="sr-only">{t.library.originalKey(songKey)}</span>
      <span
        aria-hidden
        className="grid w-[3.125rem] justify-items-center rounded-[10px] border border-border bg-card pt-1 pb-1.5"
      >
        <span className="text-[10px] font-extrabold tracking-[0.14em] text-muted-foreground uppercase">
          {t.library.keyLabel}
        </span>
        <span className="font-mono text-[19px] leading-tight font-bold text-chord">{songKey}</span>
      </span>
      {revision > 1 && (
        <span className="text-xs text-muted-foreground">{t.library.revision(revision)}</span>
      )}
    </span>
  );
}
