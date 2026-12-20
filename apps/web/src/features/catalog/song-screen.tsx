'use client';

import { shapeKey } from '@missa/chords';
import { CapoControl } from '../../components/capo-control';
import { useSongArrangement, useSong, useMessages } from '@missa/app-core';
import type { SongDetail } from '@missa/api-client';

import { ChevronLeft } from 'lucide-react';
import Link from 'next/link';

import { TransposedChordSheet } from '../../components/chord-sheet';
import { KeyStepper } from '../../components/key-stepper';
import { PageHeader } from '../../components/page-header';
import { ErrorState, LoadingState, StatusMessage } from '../../components/states';
import { ButtonLink } from '../../components/ui/button';
import { AddToPlaylist } from './add-to-playlist';
import { fromLibrary, useLibraryBack } from './library-location';
import { ReportSong } from './report-song';
import { SongShare } from './song-share';
import { ListenLinks } from '../../components/listen-links';

export function SongScreen({ songId }: { songId: string }) {
  const t = useMessages();
  const song = useSong(songId);
  if (song.isPending) return <LoadingState label={t.song.loading} />;
  if (song.isError) return <ErrorState error={song.error} onRetry={() => void song.refetch()} />;
  return <SongDetails detail={song.data} />;
}

function SongDetails({ detail }: { detail: SongDetail }) {
  const t = useMessages();
  const { song, latest, versions, proposed, rejected, canPropose, reportedByMe } = detail;
  const { capo, setCapo, readingKey, setReadingKey } = useSongArrangement(
    song.id,
    latest.originalKey,
  );
  const library = useLibraryBack();

  return (
    <article className="grid gap-6">
      {/* Abaixo de 1024 px esse caminho já está no topo da tela. */}
      <Link
        href={library}
        className="hidden min-h-11 items-center gap-1 justify-self-start font-semibold text-primary no-underline lg:inline-flex"
      >
        <ChevronLeft aria-hidden size={20} strokeWidth={1.75} />
        {t.navigation.backTo(t.navigation.library)}
      </Link>
      <PageHeader
        eyebrow={<ArtistLinks song={song} />}
        title={song.title}
        actions={
          (song.status === 'published' || canPropose) && (
            <>
              {song.status === 'published' && (
                <ButtonLink href={fromLibrary(`/play/song/${song.id}`, library)}>
                  {t.song.openMusicianMode}
                </ButtonLink>
              )}
              {song.status === 'published' && (
                <AddToPlaylist songId={song.id} arrangement={{ key: readingKey, capo }} />
              )}
              {canPropose && (
                <ButtonLink variant="outline" href={`/songs/${song.id}/new-version`}>
                  {t.song.proposeVersion}
                </ButtonLink>
              )}
            </>
          )
        }
        description={
          <div className="flex flex-wrap items-center gap-2">
            {song.status !== 'published' && (
              <span className="badge badge-warning">{t.songStatuses[song.status]}</span>
            )}
            {song.tags.moments.map((moment) => (
              <span key={moment} className="badge">
                {t.moments[moment]}
              </span>
            ))}
            {song.tags.seasons.map((season) => (
              <span key={season} className="badge">
                {t.seasons[season]}
              </span>
            ))}
            {song.tags.themes.map((theme) => (
              <span key={theme} className="badge">
                {t.themes[theme]}
              </span>
            ))}
            <span className="text-sm">{t.song.versionCount(versions.length)}</span>
          </div>
        }
      />
      {song.status === 'pending' && <StatusMessage>{t.editor.submitted}</StatusMessage>}
      {rejected && (
        <div className="notice notice-danger">
          <p className="font-semibold">{t.song.rejected}</p>
          <p>{rejected.rejectionReason}</p>
        </div>
      )}
      {proposed && (
        <section className="notice notice-warning grid gap-3" aria-labelledby="proposal-title">
          <h2 id="proposal-title" className="text-lg">
            {t.song.proposalTitle}
          </h2>
          <p>{t.song.proposalNotice(proposed.originalKey)}</p>
          <div className="panel p-4">
            <TransposedChordSheet
              source={proposed.chordPro}
              originalKey={proposed.originalKey}
              displayKey={proposed.originalKey}
            />
          </div>
        </section>
      )}
      <ListenLinks links={song.links} />
      <section
        aria-label={t.song.readingAdjustments}
        className="panel grid gap-3 justify-self-stretch p-4 sm:max-w-xl"
      >
        <div className="flex flex-wrap items-start gap-x-6 gap-y-3">
          <div className="grid justify-items-start gap-1">
            <span className="text-sm font-semibold" aria-hidden>
              {t.song.readingKey}
            </span>
            <KeyStepper
              label={t.song.readingKey}
              value={readingKey}
              originalKey={latest.originalKey}
              onChange={setReadingKey}
            />
          </div>
          <CapoControl soundKey={readingKey} value={capo} onChange={setCapo} />
        </div>
        <p className="text-sm text-muted-foreground">{t.song.readingKeyHint(latest.originalKey)}</p>
      </section>
      <div className="panel p-4">
        <TransposedChordSheet
          source={latest.chordPro}
          originalKey={latest.originalKey}
          displayKey={shapeKey(readingKey, capo)}
          showDiagrams
        />
      </div>
      {song.status === 'published' && <SongShare songId={song.id} title={song.title} />}
      {song.status === 'published' && <ReportSong songId={song.id} reported={reportedByMe} />}
    </article>
  );
}

/** Cada artista do crédito abre a própria página; sem artistas ligados, só o texto do crédito. */
function ArtistLinks({ song }: { song: SongDetail['song'] }) {
  const t = useMessages();
  const library = useLibraryBack();
  if (song.artists.length === 0) return <>{song.artist}</>;
  return (
    <>
      {song.artists.map((artist, position) => (
        <span key={artist.id}>
          {position > 0 && ' / '}
          <Link
            href={fromLibrary(`/artists/${encodeURIComponent(artist.id)}`, library)}
            aria-label={t.artist.open(artist.name)}
          >
            {artist.name}
          </Link>
        </span>
      ))}
    </>
  );
}
